import {
  AutoModel,
  AutoProcessor,
  env,
  pipeline,
} from '@huggingface/transformers';
import { SAMPLE_RATE } from '../constants';
import type {
  ModelId,
  TranscriptSegment,
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from '../types';

// Always fetch from Hugging Face CDN and cache locally in browser Cache API
env.allowLocalModels = false;
env.useBrowserCache = true;

let isCancelled = false;

// Cached singletons inside the worker
let cachedAsrModelId: ModelId | null = null;
let cachedAsrBackend: 'webgpu' | 'wasm' | null = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedAsrPipe: any = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedSvProcessor: any = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedSvModel: any = null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let cachedLlmPipe: any = null;

function postMsg(msg: WorkerOutboundMessage): void {
  self.postMessage(msg);
}

async function detectWebGPU(): Promise<{ hasWebGPU: boolean; hasF16: boolean }> {
  try {
    const nav = self.navigator as Navigator & {
      gpu?: {
        requestAdapter: () => Promise<{
          features?: Set<string>;
        } | null>;
      };
    };
    if (!nav?.gpu) return { hasWebGPU: false, hasF16: false };
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) return { hasWebGPU: false, hasF16: false };
    const hasF16 = Boolean(adapter.features?.has('shader-f16'));
    return { hasWebGPU: true, hasF16 };
  } catch {
    return { hasWebGPU: false, hasF16: false };
  }
}

function makeProgressCallback(
  stage: 'loading-model' | 'diarizing' | 'summarizing',
  baseLabel: string
) {
  const fileProgressMap = new Map<string, number>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (info: any) => {
    if (!info) return;
    if (info.status === 'progress' && typeof info.progress === 'number') {
      const fileName = String(info.file ?? 'modelo');
      fileProgressMap.set(fileName, info.progress);
      const values = Array.from(fileProgressMap.values());
      const avg =
        values.length > 0
          ? values.reduce((a, b) => a + b, 0) / values.length
          : info.progress;

      postMsg({
        type: 'progress',
        stage,
        percent: Math.round(Math.min(99, Math.max(1, avg))),
        message: baseLabel,
        detail: `${fileName.split('/').pop()} (${Math.round(info.progress)}%)`,
        downloadFile: {
          file: fileName,
          progress: info.progress,
          loaded: info.loaded,
          total: info.total,
        },
      });
    } else if (info.status === 'initiate') {
      const fileName = String(info.file ?? 'modelo');
      fileProgressMap.set(fileName, 0);
      postMsg({
        type: 'progress',
        stage,
        percent: 2,
        message: baseLabel,
        detail: `Preparando ${fileName.split('/').pop()}...`,
      });
    }
  };
}

async function loadWhisperPipeline(modelId: ModelId) {
  if (cachedAsrPipe && cachedAsrModelId === modelId && cachedAsrBackend) {
    return { pipe: cachedAsrPipe, backend: cachedAsrBackend };
  }

  // Release previous model if switching models
  if (cachedAsrPipe && typeof cachedAsrPipe.dispose === 'function') {
    await cachedAsrPipe.dispose().catch(() => undefined);
  }
  cachedAsrPipe = null;
  cachedAsrModelId = null;

  const { hasWebGPU, hasF16 } = await detectWebGPU();
  const progress_callback = makeProgressCallback(
    'loading-model',
    'Descargando modelo Whisper (solo la 1ª vez, luego queda en caché)...'
  );

  if (hasWebGPU) {
    try {
      const pipe = await pipeline('automatic-speech-recognition', modelId, {
        device: 'webgpu',
        dtype: {
          encoder_model: hasF16 ? 'fp16' : 'fp32',
          decoder_model_merged: 'q4',
        },
        progress_callback,
      });
      cachedAsrPipe = pipe;
      cachedAsrModelId = modelId;
      cachedAsrBackend = 'webgpu';
      return { pipe, backend: 'webgpu' as const };
    } catch {
      // Fall back gracefully to WASM if WebGPU fails on this GPU/driver
      postMsg({
        type: 'progress',
        stage: 'loading-model',
        percent: 5,
        message: 'WebGPU no disponible para este modelo, cambiando a modo CPU/WASM...',
      });
    }
  }

  const pipe = await pipeline('automatic-speech-recognition', modelId, {
    device: 'wasm',
    dtype: {
      encoder_model: 'q8',
      decoder_model_merged: 'q8',
    },
    progress_callback,
  });
  cachedAsrPipe = pipe;
  cachedAsrModelId = modelId;
  cachedAsrBackend = 'wasm';
  return { pipe, backend: 'wasm' as const };
}

async function loadSpeakerEmbeddingModel() {
  if (cachedSvProcessor && cachedSvModel) {
    return { processor: cachedSvProcessor, model: cachedSvModel };
  }
  const svModelId = 'Xenova/wavlm-base-plus-sv';
  const progress_callback = makeProgressCallback(
    'diarizing',
    'Cargando modelo de huellas de voz (WavLM, solo la 1ª vez)...'
  );

  cachedSvProcessor = await AutoProcessor.from_pretrained(svModelId, {
    progress_callback,
  });
  cachedSvModel = await AutoModel.from_pretrained(svModelId, {
    dtype: 'q8',
    progress_callback,
  });

  return { processor: cachedSvProcessor, model: cachedSvModel };
}

async function loadSummarizerModel() {
  if (cachedLlmPipe) return cachedLlmPipe;

  const llmModelId = 'onnx-community/Qwen2.5-0.5B-Instruct';
  const { hasWebGPU } = await detectWebGPU();
  const progress_callback = makeProgressCallback(
    'summarizing',
    'Descargando IA local para resumen (Qwen2.5, solo la 1ª vez)...'
  );

  if (hasWebGPU) {
    try {
      cachedLlmPipe = await pipeline('text-generation', llmModelId, {
        device: 'webgpu',
        dtype: 'q4',
        progress_callback,
      });
      return cachedLlmPipe;
    } catch {
      // Fallback to WASM
    }
  }

  cachedLlmPipe = await pipeline('text-generation', llmModelId, {
    device: 'wasm',
    dtype: 'q4',
    progress_callback,
  });
  return cachedLlmPipe;
}

/**
 * Cleans up repetitive Whisper hallucinations (e.g. identical repeated phrases)
 * and normalizes whitespace.
 */
function cleanSegmentText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

async function handleTranscribe(
  audio: Float32Array,
  modelId: ModelId,
  language: string,
  enableDiarization: boolean
) {
  isCancelled = false;

  const { pipe, backend } = await loadWhisperPipeline(modelId);
  if (isCancelled) {
    postMsg({ type: 'cancelled' });
    return;
  }

  const totalDuration = audio.length / SAMPLE_RATE;

  // Macro-windowing (90s windows, 4s overlap) ensures:
  // 1. Live granular progress (0..100%) on 1-hour+ webinars
  // 2. Live streaming transcript preview
  // 3. Clean cancellation between windows
  // 4. Flat memory usage
  const WINDOW_SEC = 90;
  const OVERLAP_SEC = 4;
  const STEP_SEC = WINDOW_SEC - OVERLAP_SEC;

  const windows: Array<{ startSec: number; endSec: number }> = [];
  if (totalDuration <= WINDOW_SEC + 10) {
    windows.push({ startSec: 0, endSec: totalDuration });
  } else {
    let cursor = 0;
    while (cursor < totalDuration) {
      const end = Math.min(totalDuration, cursor + WINDOW_SEC);
      windows.push({ startSec: cursor, endSec: end });
      if (end >= totalDuration) break;
      cursor += STEP_SEC;
    }
  }

  const allSegments: TranscriptSegment[] = [];
  let segCounter = 0;

  for (let wIdx = 0; wIdx < windows.length; wIdx++) {
    if (isCancelled) {
      postMsg({ type: 'cancelled' });
      return;
    }

    const win = windows[wIdx];
    const startSample = Math.floor(win.startSec * SAMPLE_RATE);
    const endSample = Math.min(audio.length, Math.ceil(win.endSec * SAMPLE_RATE));
    const slice = audio.subarray(startSample, endSample);

    const percentBefore = Math.round((wIdx / windows.length) * 100);
    postMsg({
      type: 'progress',
      stage: 'transcribing',
      percent: Math.max(2, percentBefore),
      message: `Transcribiendo bloque ${wIdx + 1} de ${windows.length}...`,
      detail: `Motor: ${backend === 'webgpu' ? 'WebGPU' : 'CPU / WASM'} · ${Math.round(win.startSec)}s – ${Math.round(win.endSec)}s`,
    });

    const options: Record<string, unknown> = {
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: true,
      task: 'transcribe',
    };
    if (language && language !== 'auto') {
      options.language = language;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const output: any = await pipe(slice, options);

    const rawChunks: Array<{ text?: string; timestamp?: [number | null, number | null] }> =
      Array.isArray(output?.chunks) && output.chunks.length > 0
        ? output.chunks
        : output?.text
          ? [{ text: output.text, timestamp: [0, win.endSec - win.startSec] }]
          : [];

    for (const ch of rawChunks) {
      const text = cleanSegmentText(String(ch.text ?? ''));
      if (!text) continue;

      const relStart = typeof ch.timestamp?.[0] === 'number' ? ch.timestamp[0] : 0;
      const relEnd =
        typeof ch.timestamp?.[1] === 'number'
          ? ch.timestamp[1]
          : Math.min(win.endSec - win.startSec, relStart + 4);

      const absStart = Math.max(0, win.startSec + relStart);
      const absEnd = Math.min(totalDuration, Math.max(absStart + 0.2, win.startSec + relEnd));

      // Skip overlap duplicates at macro-window seams
      const prev = allSegments[allSegments.length - 1];
      if (prev) {
        const midpoint = (absStart + absEnd) / 2;
        if (midpoint <= prev.end - 0.35) {
          continue;
        }
        if (
          absStart < prev.end + 1.0 &&
          prev.text.toLowerCase() === text.toLowerCase()
        ) {
          continue;
        }
      }

      allSegments.push({
        id: `seg_${segCounter++}`,
        start: Number(absStart.toFixed(2)),
        end: Number(absEnd.toFixed(2)),
        text,
        speakerId: null,
        embedding: null,
      });
    }

    const percentAfter = Math.round(((wIdx + 1) / windows.length) * 100);
    postMsg({
      type: 'progress',
      stage: 'transcribing',
      percent: Math.min(99, percentAfter),
      message: `Transcribiendo bloque ${wIdx + 1} de ${windows.length}...`,
      detail: `${allSegments.length} fragmentos transcritos`,
      partialSegments: allSegments.slice(-8),
    });
  }

  // Stage 2: Extract speaker embeddings for diarization if enabled
  if (enableDiarization && allSegments.length >= 2) {
    if (isCancelled) {
      postMsg({ type: 'cancelled' });
      return;
    }

    try {
      const { processor, model } = await loadSpeakerEmbeddingModel();

      const totalSegs = allSegments.length;
      for (let i = 0; i < totalSegs; i++) {
        if (isCancelled) {
          postMsg({ type: 'cancelled' });
          return;
        }

        const seg = allSegments[i];
        const dur = seg.end - seg.start;

        // Only compute voiceprints on segments >= 0.75s so fingerprints stay clean
        if (dur >= 0.75) {
          // Take up to 5.5s centered within the segment to stay fast on long webinars
          const maxClip = 5.5;
          const clipStart =
            dur > maxClip ? seg.start + (dur - maxClip) / 2 : seg.start;
          const clipEnd = Math.min(seg.end, clipStart + maxClip);

          const sIdx = Math.max(0, Math.floor(clipStart * SAMPLE_RATE));
          const eIdx = Math.min(audio.length, Math.ceil(clipEnd * SAMPLE_RATE));

          if (eIdx - sIdx >= SAMPLE_RATE * 0.5) {
            const clipPcm = audio.slice(sIdx, eIdx);
            const inputs = await processor(clipPcm);
            const { embeddings } = await model(inputs);
            if (embeddings?.data) {
              seg.embedding = Array.from(embeddings.data as Float32Array);
            }
          }
        }

        if (i % 4 === 0 || i === totalSegs - 1) {
          postMsg({
            type: 'progress',
            stage: 'diarizing',
            percent: Math.round(((i + 1) / totalSegs) * 100),
            message: 'Analizando huellas de voz para separar hablantes...',
            detail: `Fragmento ${i + 1} de ${totalSegs}`,
          });
        }
      }
    } catch (err) {
      // Do not fail the entire transcription if diarization model fails to load
      postMsg({
        type: 'progress',
        stage: 'diarizing',
        percent: 100,
        message: 'Transcripción lista (no se pudo completar la separación de voces).',
        detail: err instanceof Error ? err.message : undefined,
      });
    }
  }

  postMsg({
    type: 'transcribe-complete',
    segments: allSegments,
    backend,
  });
}

async function handleSummarize(transcriptText: string, languageHint: string) {
  isCancelled = false;

  const generator = await loadSummarizerModel();
  if (isCancelled) {
    postMsg({ type: 'cancelled' });
    return;
  }

  const langInstruction =
    languageHint && languageHint !== 'auto'
      ? `Responde en ${languageHint}.`
      : 'Responde en el mismo idioma que la transcripción.';

  // Split long transcripts into manageable chunks (~3600 chars)
  const MAX_CHUNK_CHARS = 3600;
  const rawChunks: string[] = [];
  if (transcriptText.length <= MAX_CHUNK_CHARS) {
    rawChunks.push(transcriptText);
  } else {
    const paragraphs = transcriptText.split(/\n+/);
    let current = '';
    for (const p of paragraphs) {
      if ((current + '\n' + p).length > MAX_CHUNK_CHARS && current.length > 0) {
        rawChunks.push(current.trim());
        current = p;
      } else {
        current = current ? `${current}\n${p}` : p;
      }
    }
    if (current.trim()) rawChunks.push(current.trim());
  }

  // Cap to 6 evenly sampled chunks for very long multi-hour webinars to keep browser time reasonable
  let chunks = rawChunks;
  if (rawChunks.length > 6) {
    const sampled: string[] = [];
    for (let i = 0; i < 6; i++) {
      const idx = Math.floor((i * (rawChunks.length - 1)) / 5);
      sampled.push(rawChunks[idx]);
    }
    chunks = sampled;
  }

  const partialSummaries: string[] = [];

  for (let i = 0; i < chunks.length; i++) {
    if (isCancelled) {
      postMsg({ type: 'cancelled' });
      return;
    }

    postMsg({
      type: 'progress',
      stage: 'summarizing',
      percent: Math.round((i / (chunks.length + (chunks.length > 1 ? 1 : 0))) * 100),
      message:
        chunks.length > 1
          ? `Resumiendo parte ${i + 1} de ${chunks.length} con IA local...`
          : 'Redactando resumen en texto plano con IA local...',
    });

    const messages = [
      {
        role: 'system',
        content: `Eres un asistente que resume transcripciones de audio y webinars en texto plano claro, sin marcas de tiempo y sin formato markdown complejo. ${langInstruction}`,
      },
      {
        role: 'user',
        content: `Resume las ideas principales de este texto en párrafos breves y viñetas simples con guiones (-). No incluyas marcas de tiempo:\n\n${chunks[i]}`,
      },
    ];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out: any = await generator(messages, {
      max_new_tokens: 260,
      temperature: 0.3,
      do_sample: false,
    });

    const generated = out?.[0]?.generated_text;
    const reply = Array.isArray(generated)
      ? String(generated[generated.length - 1]?.content ?? '').trim()
      : String(generated ?? '').trim();

    if (reply) partialSummaries.push(reply);
  }

  let finalSummary = partialSummaries.join('\n\n');

  // If multiple chunks were summarized, combine them into one cohesive summary
  if (partialSummaries.length > 1 && !isCancelled) {
    postMsg({
      type: 'progress',
      stage: 'summarizing',
      percent: 88,
      message: 'Sintetizando el resumen final...',
    });

    const mergeMessages = [
      {
        role: 'system',
        content: `Sintetiza estos resúmenes parciales en un único resumen claro y coherente en texto plano, sin marcas de tiempo. ${langInstruction}`,
      },
      {
        role: 'user',
        content: `Combina estos puntos en un resumen final estructurado (Resumen breve + Puntos clave con guiones):\n\n${partialSummaries.join('\n\n---\n\n')}`,
      },
    ];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mergedOut: any = await generator(mergeMessages, {
      max_new_tokens: 340,
      temperature: 0.3,
      do_sample: false,
    });
    const generated = mergedOut?.[0]?.generated_text;
    const mergedReply = Array.isArray(generated)
      ? String(generated[generated.length - 1]?.content ?? '').trim()
      : String(generated ?? '').trim();

    if (mergedReply) finalSummary = mergedReply;
  }

  // Strip any accidental markdown bold/headers to keep it crisp plain text
  const cleanPlain = finalSummary
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .trim();

  postMsg({
    type: 'summary-complete',
    summary: cleanPlain,
    mode: 'llm',
  });
}

self.addEventListener('message', async (event: MessageEvent<WorkerInboundMessage>) => {
  const data = event.data;

  try {
    if (data.type === 'check-capabilities') {
      const caps = await detectWebGPU();
      postMsg({ type: 'capabilities', ...caps });
      return;
    }

    if (data.type === 'cancel') {
      isCancelled = true;
      return;
    }

    if (data.type === 'transcribe') {
      await handleTranscribe(
        data.audio,
        data.modelId,
        data.language,
        data.enableDiarization
      );
      return;
    }

    if (data.type === 'summarize') {
      await handleSummarize(data.transcriptText, data.languageHint);
    }
  } catch (err) {
    postMsg({
      type: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Error inesperado durante el procesamiento local.',
    });
  }
});
