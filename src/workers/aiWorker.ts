import {
  AutoModel,
  AutoProcessor,
  env,
  pipeline,
} from '@huggingface/transformers';
import { SAMPLE_RATE } from '../constants';
import type {
  ComputeBackend,
  ModelId,
  TranscriptSegment,
  WorkerInboundMessage,
  WorkerOutboundMessage,
} from '../types';

// Always fetch from Hugging Face CDN and cache locally in browser Cache API
env.allowLocalModels = false;
env.useBrowserCache = true;

// Crucial for GitHub Pages (no COOP/COEP SharedArrayBuffer) and mobile browsers:
// Avoid nested worker spawning and SharedArrayBuffer stalls inside ONNX Runtime Web.
const wasmBackend = env.backends?.onnx?.wasm as
  | { numThreads?: number; proxy?: boolean }
  | undefined;
if (wasmBackend) {
  wasmBackend.proxy = false;
  if (!self.crossOriginIsolated) {
    wasmBackend.numThreads = 1;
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
}> {
  const isMobile = isMobileDevice();
  try {
    const nav = self.navigator as Navigator & {
      gpu?: {
        requestAdapter: () => Promise<{
          features?: Set<string>;
        } | null>;
      };
    };
    if (!nav?.gpu) return { hasWebGPU: false, hasF16: false, isMobile };
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) return { hasWebGPU: false, hasF16: false, isMobile };
    const hasF16 = Boolean(adapter.features?.has('shader-f16'));
    return { hasWebGPU: true, hasF16, isMobile };
  } catch {
    return { hasWebGPU: false, hasF16: false, isMobile };
  }
}

function makeProgressCallback(
  stage: 'loading-model' | 'diarizing',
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

  // Android/iOS mobile WebGPU frequently deadlocks ONNX Runtime Web on Adreno/Mali GPUs.
  // In 'auto' mode, use rock-solid WASM q8 on mobile and WebGPU on desktop.
  const shouldTryWebGPU =
    preferredBackend === 'webgpu'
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
    'Baixando modelo Whisper (só a 1ª vez, logo queda en caché)...'
  );

  if (shouldTryWebGPU) {
    try {
      // Use fp32 encoder for tiny/base/small (avoids fp16 NaNs/stalls across GPU drivers)
      // and fp16 only for large-v3-turbo when shader-f16 is supported.
      const useFp16Encoder =
        hasF16 && modelId === 'onnx-community/whisper-large-v3-turbo';

      const pipe = await pipeline('automatic-speech-recognition', modelId, {
        device: 'webgpu',
        dtype: {
          encoder_model: useFp16Encoder ? 'fp16' : 'fp32',
          decoder_model_merged: 'q4',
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
  return text.replace(/\s+/g, ' ').trim();
}

async function handleTranscribe(
  audio: Float32Array,
  modelId: ModelId,
  language: string,
  enableDiarization: boolean,
  preferredBackend: ComputeBackend
) {
  isCancelled = false;

  let { pipe, backend, isMobile } = await loadWhisperPipeline(
    modelId,
    preferredBackend
  );
  if (isCancelled) {
    postMsg({ type: 'cancelled' });
    return;
  }

  const totalDuration = audio.length / SAMPLE_RATE;

  // 30-second native Whisper windows (with 2s overlap) provide:
  // 1. Immediate progress updates on every single chunk (never looks frozen at 2%!)
  // 2. 3x lower peak memory usage on mobile phones
  // 3. Live streaming text every few seconds
  const WINDOW_SEC = 30;
  const OVERLAP_SEC = 2;
  const STEP_SEC = WINDOW_SEC - OVERLAP_SEC;

  const windows: Array<{ startSec: number; endSec: number }> = [];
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
      message: `Transcribindo bloque ${wIdx + 1} de ${windows.length}...`,
      detail: `Motor: ${backend === 'webgpu' ? 'WebGPU' : 'CPU / WASM'} · ${Math.round(win.startSec)}s – ${Math.round(win.endSec)}s`,
    });

    const effectiveLanguage =
      language && language !== 'auto' ? language : 'galician';

    const options: Record<string, unknown> = {
      return_timestamps: true,
      task: 'transcribe',
      language: effectiveLanguage,
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let output: any;
    try {
      output = await pipe(slice, options);
    } catch (err) {
      // Runtime fallback: if WebGPU crashes/loses device during inference, seamlessly switch to WASM and retry!
      if (backend === 'webgpu') {
        postMsg({
          type: 'progress',
          stage: 'loading-model',
          percent: Math.max(5, percentBefore),
          message: 'WebGPU fallou neste bloque, cambiando a CPU/WASM...',
          detail: err instanceof Error ? err.message : undefined,
        });
        const fallback = await loadWhisperPipeline(modelId, 'wasm');
        pipe = fallback.pipe;
        backend = fallback.backend;
        output = await pipe(slice, options);
      } else {
        throw err;
      }
    }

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
      const absEnd = Math.min(
        totalDuration,
        Math.max(absStart + 0.2, win.startSec + relEnd)
      );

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
      message: `Transcribindo bloque ${wIdx + 1} de ${windows.length}...`,
      detail: `${allSegments.length} bloques transcritos`,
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
      const maxClip = isMobile ? 3.5 : 5.5;

      const totalSegs = allSegments.length;
      for (let i = 0; i < totalSegs; i++) {
        if (isCancelled) {
          postMsg({ type: 'cancelled' });
          return;
        }

        const seg = allSegments[i];
        const dur = seg.end - seg.start;

        if (dur >= 0.75) {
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

        if (i % 2 === 0 || i === totalSegs - 1) {
          postMsg({
            type: 'progress',
            stage: 'diarizing',
            percent: Math.round(((i + 1) / totalSegs) * 100),
            message: 'Analizando huellas de voz para separar falantes...',
            detail: `Bloque ${i + 1} de ${totalSegs}`,
          });
        }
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
