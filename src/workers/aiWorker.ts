import {
  AutoModel,
  AutoProcessor,
  env,
  pipeline,
} from '@huggingface/transformers';
import { NOS_GALICIAN_MODEL_ID, SAMPLE_RATE } from '../constants';
import type {
  ComputeBackend,
  ModelId,
  TranscriptSegment,
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from '../types';
import { sanitizeWhisperText } from '../utils/srt';
import { segmentSpeechByPauses } from '../utils/vadSegmenter';

// Always fetch from Hugging Face CDN and cache locally in browser Cache API
env.allowLocalModels = false;
env.useBrowserCache = true;

// Configure ONNX Runtime Web WASM threads safely:
// - With COOP/COEP active (crossOriginIsolated = true via coi-serviceworker), use multi-core SIMD!
// - Without crossOriginIsolated, pin to 1 thread so it never stalls on SharedArrayBuffer.
const computedWasmThreads = self.crossOriginIsolated
  ? Math.min(8, Math.max(2, self.navigator?.hardwareConcurrency || 4))
  : 1;

const wasmBackend = env.backends?.onnx?.wasm as
  | { numThreads?: number; proxy?: boolean; wasmPaths?: string }
  | undefined;
if (wasmBackend) {
  wasmBackend.proxy = false;
  wasmBackend.numThreads = computedWasmThreads;
}

function configureWasmPaths(baseUrl?: string): void {
  if (!wasmBackend) return;
  if (baseUrl) {
    wasmBackend.wasmPaths = `${baseUrl.replace(/\/+$/, '')}/ort/`;
  }
}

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

function postMsg(msg: WorkerOutboundMessage): void {
  self.postMessage(msg);
}

function isMobileDevice(): boolean {
  try {
    const ua = self.navigator?.userAgent ?? '';
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(
      ua
    );
  } catch {
    return false;
  }
}

async function detectCapabilities(): Promise<{
  hasWebGPU: boolean;
  hasF16: boolean;
  isMobile: boolean;
  wasmThreads: number;
}> {
  const isMobile = isMobileDevice();
  try {
    const nav = self.navigator as Navigator & {
      gpu?: {
        requestAdapter: () => Promise<{
          features?: Set<string>;
          isFallbackAdapter?: boolean;
          info?: {
            vendor?: string;
            architecture?: string;
            description?: string;
            device?: string;
          };
        } | null>;
      };
    };
    if (!nav?.gpu) {
      return {
        hasWebGPU: false,
        hasF16: false,
        isMobile,
        wasmThreads: computedWasmThreads,
      };
    }

    const adapter = await nav.gpu.requestAdapter();
    if (!adapter || adapter.isFallbackAdapter) {
      return {
        hasWebGPU: false,
        hasF16: false,
        isMobile,
        wasmThreads: computedWasmThreads,
      };
    }

    // Reject software WebGPU renderers (SwiftShader / llvmpipe / CPU) common in embedded Linux webviews
    const infoStr = [
      adapter.info?.vendor,
      adapter.info?.architecture,
      adapter.info?.description,
      adapter.info?.device,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (
      infoStr.includes('swiftshader') ||
      infoStr.includes('llvmpipe') ||
      infoStr.includes('software') ||
      infoStr.includes('basic render')
    ) {
      return {
        hasWebGPU: false,
        hasF16: false,
        isMobile,
        wasmThreads: computedWasmThreads,
      };
    }

    const hasF16 = Boolean(adapter.features?.has('shader-f16'));
    return {
      hasWebGPU: true,
      hasF16,
      isMobile,
      wasmThreads: computedWasmThreads,
    };
  } catch {
    return {
      hasWebGPU: false,
      hasF16: false,
      isMobile,
      wasmThreads: computedWasmThreads,
    };
  }
}

function makeProgressCallback(
  stage: 'loading-model' | 'diarizing',
  baseLabel: string,
  backendHint?: 'webgpu' | 'wasm'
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
        backend: backendHint,
        downloadFile: {
          file: fileName,
          progress: info.progress,
          loaded: info.loaded,
          total: info.total,
        },
      });
    } else if (info.status === 'done') {
      const fileName = String(info.file ?? 'modelo');
      fileProgressMap.set(fileName, 100);
      const values = Array.from(fileProgressMap.values());
      const avg =
        values.length > 0
          ? values.reduce((a, b) => a + b, 0) / values.length
          : 100;
      postMsg({
        type: 'progress',
        stage,
        percent: Math.round(Math.min(99, Math.max(1, avg))),
        message: fileName.endsWith('.onnx')
          ? 'Inicializando modelo na memoria...'
          : baseLabel,
        detail: `${fileName.split('/').pop()} listo`,
        backend: backendHint,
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
        backend: backendHint,
      });
    }
  };
}

async function disposeAsrCache() {
  if (cachedAsrPipe && typeof cachedAsrPipe.dispose === 'function') {
    await cachedAsrPipe.dispose().catch(() => undefined);
  }
  cachedAsrPipe = null;
  cachedAsrModelId = null;
  cachedAsrBackend = null;
}

async function loadWhisperPipeline(
  modelId: ModelId,
  preferredBackend: ComputeBackend
) {
  const { hasWebGPU, hasF16, isMobile } = await detectCapabilities();

  const isNosGalician = modelId === NOS_GALICIAN_MODEL_ID;
  const isTurbo =
    modelId === 'onnx-community/whisper-large-v3-turbo' || isNosGalician;

  // Proxecto Nós ONNX repo has NO encoder_model_fp16.onnx, and q4/q4f16 on Whisper's
  // 32-layer audio encoder overflows into gibberish. Using q8 encoder (int8 weights + fp32
  // activations) + q4 decoder on multi-threaded WASM SIMD guarantees clean Galician output.
  const shouldTryWebGPU = isNosGalician
    ? false
    : preferredBackend === 'webgpu'
      ? hasWebGPU
      : preferredBackend === 'auto'
        ? hasWebGPU && !isMobile
        : false;

  const targetBackend: 'webgpu' | 'wasm' = shouldTryWebGPU ? 'webgpu' : 'wasm';

  if (
    cachedAsrPipe &&
    cachedAsrModelId === modelId &&
    cachedAsrBackend === targetBackend
  ) {
    return { pipe: cachedAsrPipe, backend: cachedAsrBackend, isMobile };
  }

  await disposeAsrCache();

  const progress_callback = makeProgressCallback(
    'loading-model',
    isNosGalician
      ? 'Baixando modelo galego de Proxecto Nós (só a 1ª vez)...'
      : 'Baixando modelo Whisper (só a 1ª vez, logo queda en caché)...',
    targetBackend
  );

  if (shouldTryWebGPU) {
    try {
      const pipe = await pipeline('automatic-speech-recognition', modelId, {
        device: 'webgpu',
        dtype: {
          encoder_model:
            hasF16 && isTurbo ? ('fp16' as const) : ('fp32' as const),
          decoder_model_merged: 'q4' as const,
        },
        progress_callback,
      });
      cachedAsrPipe = pipe;
      cachedAsrModelId = modelId;
      cachedAsrBackend = 'webgpu';
      return { pipe, backend: 'webgpu' as const, isMobile };
    } catch {
      postMsg({
        type: 'progress',
        stage: 'loading-model',
        percent: 5,
        message: 'WebGPU non respondeu ben, cambiando a modo CPU/WASM...',
      });
    }
  }

  // Always keep encoder at q8 (never q4!) so Whisper audio features never corrupt,
  // while using q4 on the decoder for large-v3-turbo / Proxecto Nós to save ~580 MB RAM.
  const wasmDtype = isTurbo
    ? { encoder_model: 'q8' as const, decoder_model_merged: 'q4' as const }
    : { encoder_model: 'q8' as const, decoder_model_merged: 'q8' as const };

  const pipe = await pipeline('automatic-speech-recognition', modelId, {
    device: 'wasm',
    dtype: wasmDtype,
    progress_callback: makeProgressCallback(
      'loading-model',
      isNosGalician
        ? 'Baixando modelo galego de Proxecto Nós (só a 1ª vez)...'
        : 'Baixando modelo Whisper para CPU/WASM (só a 1ª vez)...',
      'wasm'
    ),
  });
  cachedAsrPipe = pipe;
  cachedAsrModelId = modelId;
  cachedAsrBackend = 'wasm';
  return { pipe, backend: 'wasm' as const, isMobile };
}

async function loadSpeakerEmbeddingModel() {
  if (cachedSvProcessor && cachedSvModel) {
    return { processor: cachedSvProcessor, model: cachedSvModel };
  }
  const svModelId = 'Xenova/wavlm-base-plus-sv';
  const progress_callback = makeProgressCallback(
    'diarizing',
    'Cargando modelo de huellas de voz (WavLM, só a 1ª vez)...'
  );

  cachedSvProcessor = await AutoProcessor.from_pretrained(svModelId, {
    progress_callback,
  });
  cachedSvModel = await AutoModel.from_pretrained(svModelId, {
    device: 'wasm',
    dtype: 'q8',
    progress_callback,
  });

  return { processor: cachedSvProcessor, model: cachedSvModel };
}

function cleanSegmentText(text: string): string {
  return sanitizeWhisperText(text);
}

/**
 * Fast RMS energy check so pure-silence 30s blocks are skipped in <1ms
 * instead of wasting time or causing Whisper silence hallucinations.
 */
function computeRms(slice: Float32Array): number {
  if (slice.length === 0) return 0;
  const stride = Math.max(1, Math.floor(slice.length / 4000));
  let sumSq = 0;
  let count = 0;
  for (let i = 0; i < slice.length; i += stride) {
    const v = slice[i];
    sumSq += v * v;
    count++;
  }
  return count > 0 ? Math.sqrt(sumSq / count) : 0;
}

async function handleTranscribe(
  audio: Float32Array,
  modelId: ModelId,
  language: string,
  enableDiarization: boolean,
  preferredBackend: ComputeBackend
) {
  isCancelled = false;

  let { pipe, backend } = await loadWhisperPipeline(modelId, preferredBackend);
  if (isCancelled) {
    postMsg({ type: 'cancelled' });
    return;
  }

  const totalDuration = audio.length / SAMPLE_RATE;
  const isNosGalician = modelId === NOS_GALICIAN_MODEL_ID;

  // Proxecto Nós was fine-tuned on (audio, text) pairs WITHOUT timestamp tokens
  // (generation_config.return_timestamps = false), so we segment by natural pauses
  // into 4s–14s utterances and run with return_timestamps: false!
  // Standard Whisper models keep 30s windows with native timestamps.
  let windows: Array<{ startSec: number; endSec: number }> = [];
  if (isNosGalician) {
    windows = segmentSpeechByPauses(audio, SAMPLE_RATE, {
      minChunkSec: 3.5,
      idealMaxSec: 11.0,
      hardMaxSec: 16.0,
      minPauseSec: 0.45,
    });
  } else {
    const WINDOW_SEC = 30;
    const OVERLAP_SEC = 2;
    const STEP_SEC = WINDOW_SEC - OVERLAP_SEC;

    if (totalDuration <= WINDOW_SEC + 2) {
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
  }

  const allSegments: TranscriptSegment[] = [];
  let segCounter = 0;
  const modelShort = modelId.split('/').pop() ?? modelId;
  const startTimeMs = Date.now();
  let completedWorkWindows = 0;

  for (let wIdx = 0; wIdx < windows.length; wIdx++) {
    if (isCancelled) {
      postMsg({ type: 'cancelled' });
      return;
    }

    const win = windows[wIdx];
    const startSample = Math.floor(win.startSec * SAMPLE_RATE);
    const endSample = Math.min(audio.length, Math.ceil(win.endSec * SAMPLE_RATE));
    const slice = audio.subarray(startSample, endSample);

    const engineLabel =
      backend === 'webgpu'
        ? `WebGPU · ${modelShort}`
        : `CPU/WASM (${computedWasmThreads} ${computedWasmThreads === 1 ? 'fío' : 'fíos'}) · ${modelShort}`;

    const elapsedSec = (Date.now() - startTimeMs) / 1000;
    const avgPerWin =
      completedWorkWindows > 0 ? elapsedSec / completedWorkWindows : null;
    const etaSeconds =
      avgPerWin !== null
        ? Math.max(1, Math.round(avgPerWin * (windows.length - wIdx)))
        : null;

    const percentBefore = Math.round((wIdx / windows.length) * 100);
    postMsg({
      type: 'progress',
      stage: 'transcribing',
      percent: Math.max(2, percentBefore),
      message: `Transcribindo bloque ${wIdx + 1} de ${windows.length}...`,
      detail: `${engineLabel} · ${Math.round(win.startSec)}s – ${Math.round(win.endSec)}s`,
      backend,
      etaSeconds,
    });

    // Skip near-silent chunks to prevent hallucinations and save time
    if (computeRms(slice) < 0.0015) {
      continue;
    }

    const effectiveLanguage =
      language && language !== 'auto' ? language : 'galician';

    const options: Record<string, unknown> = {
      return_timestamps: !isNosGalician,
      task: 'transcribe',
      language: effectiveLanguage,
      // Prevent runaway repetition loops ("o que é o que é...", "no, no, no...")
      max_new_tokens: isNosGalician ? 160 : 220,
      no_repeat_ngram_size: 4,
      repetition_penalty: 1.08,
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let output: any;
    try {
      output = await pipe(slice, options);
    } catch (err) {
      if (backend === 'webgpu') {
        postMsg({
          type: 'progress',
          stage: 'loading-model',
          percent: Math.max(5, percentBefore),
          message: 'WebGPU fallou neste bloque, cambiando a CPU/WASM...',
          detail: err instanceof Error ? err.message : undefined,
          backend: 'wasm',
        });
        const fallback = await loadWhisperPipeline(modelId, 'wasm');
        pipe = fallback.pipe;
        backend = fallback.backend;
        output = await pipe(slice, options);
      } else {
        throw err;
      }
    }

    completedWorkWindows++;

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

      let absStart = Math.max(0, win.startSec + relStart);
      let absEnd = Math.min(
        totalDuration,
        Math.max(absStart + 0.2, win.startSec + relEnd)
      );

      const prev = allSegments[allSegments.length - 1];
      if (prev) {
        const midpoint = (absStart + absEnd) / 2;
        if (midpoint <= prev.end - 0.35) {
          continue;
        }
        // Drop consecutive identical hallucinated lines (e.g. "O que?", "E xa.", "O que é o votar?")
        const normPrev = prev.text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
        const normCurr = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
        if (normCurr.length > 0 && normPrev === normCurr) {
          continue;
        }
        // Ensure strictly monotonic, non-overlapping SRT timestamps across 30s block seams
        if (absStart < prev.end) {
          absStart = prev.end;
          absEnd = Math.min(totalDuration, Math.max(absStart + 0.2, absEnd));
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
    const updatedElapsed = (Date.now() - startTimeMs) / 1000;
    const updatedEta =
      completedWorkWindows > 0
        ? Math.max(
            0,
            Math.round(
              (updatedElapsed / completedWorkWindows) *
                (windows.length - (wIdx + 1))
            )
          )
        : null;

    postMsg({
      type: 'progress',
      stage: 'transcribing',
      percent: Math.min(99, percentAfter),
      message: `Transcribindo bloque ${wIdx + 1} de ${windows.length}...`,
      detail: `${engineLabel} · ${allSegments.length} bloques transcritos`,
      backend,
      etaSeconds: updatedEta,
      partialSegments: allSegments.slice(-8),
    });
  }

  // Stage 2: Fast, bounded speaker embedding extraction for diarization
  // Using 2.5s clips (quadratic attention -> ~4x faster than 5.5s!) and capping to
  // <= 120 evenly-spaced segments guarantees 1-hour audio finishes in seconds, not hours.
  if (enableDiarization && allSegments.length >= 2) {
    if (isCancelled) {
      postMsg({ type: 'cancelled' });
      return;
    }

    try {
      const { processor, model } = await loadSpeakerEmbeddingModel();

      const eligibleIndices: number[] = [];
      allSegments.forEach((seg, idx) => {
        if (seg.end - seg.start >= 0.9) eligibleIndices.push(idx);
      });

      const MAX_VOICEPRINT_PASSES = 120;
      let targetIndices = eligibleIndices;
      if (eligibleIndices.length > MAX_VOICEPRINT_PASSES) {
        const stride = eligibleIndices.length / MAX_VOICEPRINT_PASSES;
        targetIndices = [];
        for (let k = 0; k < MAX_VOICEPRINT_PASSES; k++) {
          targetIndices.push(eligibleIndices[Math.floor(k * stride)]);
        }
      }

      const diarStartMs = Date.now();
      const maxClip = 2.5;

      for (let i = 0; i < targetIndices.length; i++) {
        if (isCancelled) {
          postMsg({ type: 'cancelled' });
          return;
        }

        const seg = allSegments[targetIndices[i]];
        const dur = seg.end - seg.start;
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

        const elapsedDiar = (Date.now() - diarStartMs) / 1000;
        const etaDiar =
          i >= 1
            ? Math.max(
                0,
                Math.round((elapsedDiar / (i + 1)) * (targetIndices.length - (i + 1)))
              )
            : null;

        postMsg({
          type: 'progress',
          stage: 'diarizing',
          percent: Math.round(((i + 1) / targetIndices.length) * 100),
          message: 'Analizando huellas de voz para separar falantes...',
          detail: `Mostra ${i + 1} de ${targetIndices.length}`,
          backend: 'wasm',
          etaSeconds: etaDiar,
        });
      }
    } catch (err) {
      postMsg({
        type: 'progress',
        stage: 'diarizing',
        percent: 100,
        message: 'Transcrición lista (non se puido completar a separación de voces).',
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

self.addEventListener('message', async (event: MessageEvent<WorkerInboundMessage>) => {
  const data = event.data;

  try {
    if ('baseUrl' in data && data.baseUrl) {
      configureWasmPaths(data.baseUrl);
    }

    if (data.type === 'check-capabilities') {
      const caps = await detectCapabilities();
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
        data.enableDiarization,
        data.preferredBackend ?? 'auto'
      );
    }
  } catch (err) {
    postMsg({
      type: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Erro inesperado durante o procesamento local.',
    });
  }
});
