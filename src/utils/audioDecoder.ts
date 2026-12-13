import { SAMPLE_RATE } from '../constants';
import type { DecodedAudioMeta } from '../types';

export interface DecodedAudioResult {
  pcm: Float32Array;
  meta: DecodedAudioMeta;
}

/**
 * Extracts normalized waveform bars (0.08..1.0) from a Float32Array for UI display.
 */
export function extractWaveformPeaks(pcm: Float32Array, barCount = 72): number[] {
  if (pcm.length === 0) return Array.from({ length: barCount }, () => 0.1);
  const blockSize = Math.max(1, Math.floor(pcm.length / barCount));
  const rawPeaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < barCount; i++) {
    const start = i * blockSize;
    const end = Math.min(pcm.length, start + blockSize);
    // Stride to keep peak extraction instantaneous even on 2-hour audio
    const stride = Math.max(1, Math.floor((end - start) / 256));
    let sumSq = 0;
    let count = 0;
    for (let j = start; j < end; j += stride) {
      const v = pcm[j];
      sumSq += v * v;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    rawPeaks.push(rms);
    if (rms > maxPeak) maxPeak = rms;
  }

  return rawPeaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
}

/**
 * Mixes an AudioBuffer down to mono Float32Array, resampling to 16kHz if needed.
 */
async function audioBufferToMono16k(buffer: AudioBuffer): Promise<Float32Array> {
  if (buffer.sampleRate === SAMPLE_RATE) {
    return mixChannelsToMono(buffer);
  }

  // Resample via OfflineAudioContext
  const targetLength = Math.ceil(buffer.duration * SAMPLE_RATE);
  const offline = new OfflineAudioContext(1, targetLength, SAMPLE_RATE);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start(0);
  const rendered = await offline.startRendering();
  return new Float32Array(rendered.getChannelData(0));
}

function mixChannelsToMono(buffer: AudioBuffer): Float32Array {
  const numChannels = buffer.numberOfChannels;
  const length = buffer.length;
  if (numChannels === 1) {
    return new Float32Array(buffer.getChannelData(0));
  }
  const mono = new Float32Array(length);
  const scale = 1 / numChannels;
  for (let c = 0; c < numChannels; c++) {
    const ch = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      mono[i] += ch[i] * scale;
    }
  }
  return mono;
}

/**
 * Tier 1: Fast native Web Audio API decoding (zero extra download, works for MP3, WAV, M4A, MP4, OGG, WEBM, etc.)
 */
async function decodeViaWebAudio(file: File): Promise<Float32Array> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;

  const ctx = new AudioCtx({ sampleRate: SAMPLE_RATE });
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    return await audioBufferToMono16k(decoded);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

/**
 * Tier 2: Single-threaded FFmpeg.wasm fallback for exotic video/audio containers
 * (MKV, AVI, MOV, WMA, WhatsApp .opus on Safari, etc.).
 * Uses single-threaded @ffmpeg/core so it requires ZERO SharedArrayBuffer / COOP headers
 * and works cleanly on GitHub Pages.
 */
async function decodeViaFFmpeg(
  file: File,
  onStatus?: (message: string) => void
): Promise<Float32Array> {
  onStatus?.('Cargando motor FFmpeg local (solo para este formato)...');
  const [{ FFmpeg }, { fetchFile, toBlobURL }] = await Promise.all([
    import('@ffmpeg/ffmpeg'),
    import('@ffmpeg/util'),
  ]);

  const ffmpeg = new FFmpeg();
  const cdnMirrors = [
    'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd',
    'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd',
  ];

  let loaded = false;
  let lastError: unknown = null;
  for (const baseURL of cdnMirrors) {
    try {
      const coreURL = await toBlobURL(
        `${baseURL}/ffmpeg-core.js`,
        'text/javascript'
      );
      const wasmURL = await toBlobURL(
        `${baseURL}/ffmpeg-core.wasm`,
        'application/wasm'
      );
      await ffmpeg.load({ coreURL, wasmURL });
      loaded = true;
      break;
    } catch (err) {
      lastError = err;
    }
  }

  if (!loaded) {
    throw new Error(
      `No se pudo cargar el decodificador FFmpeg local: ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`
    );
  }

  const ext = file.name.includes('.')
    ? file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
    : '.bin';
  const inputName = `input${ext}`;
  const outputName = 'output.pcm';

  onStatus?.('Extrayendo pista de audio en local con FFmpeg...');
  try {
    await ffmpeg.writeFile(inputName, await fetchFile(file));
    await ffmpeg.exec([
      '-i',
      inputName,
      '-vn',
      '-ac',
      '1',
      '-ar',
      String(SAMPLE_RATE),
      '-f',
      'f32le',
      outputName,
    ]);

    const raw = (await ffmpeg.readFile(outputName)) as Uint8Array;
    // Copy into aligned Float32Array
    const aligned = new ArrayBuffer(raw.byteLength);
    new Uint8Array(aligned).set(raw);
    const pcm = new Float32Array(aligned);
    return pcm;
  } finally {
    await ffmpeg.deleteFile(inputName).catch(() => undefined);
    await ffmpeg.deleteFile(outputName).catch(() => undefined);
    ffmpeg.terminate();
  }
}

/**
 * Decodes ANY audio or video file completely locally into 16kHz mono Float32Array PCM.
 */
export async function decodeAudioFile(
  file: File,
  onStatus?: (message: string) => void
): Promise<DecodedAudioResult> {
  const lowerName = file.name.toLowerCase();
  // Containers browsers almost never decode natively -> go straight to FFmpeg
  const forceFFmpeg =
    lowerName.endsWith('.mkv') ||
    lowerName.endsWith('.avi') ||
    lowerName.endsWith('.wma') ||
    lowerName.endsWith('.flv') ||
    lowerName.endsWith('.amr');

  let pcm: Float32Array;
  let engine: 'web-audio' | 'ffmpeg' = 'web-audio';

  if (!forceFFmpeg) {
    try {
      onStatus?.('Leyendo y decodificando audio en tu navegador...');
      pcm = await decodeViaWebAudio(file);
      engine = 'web-audio';
    } catch {
      onStatus?.(
        'Formato especial detectado. Activando FFmpeg local en el navegador...'
      );
      pcm = await decodeViaFFmpeg(file, onStatus);
      engine = 'ffmpeg';
    }
  } else {
    pcm = await decodeViaFFmpeg(file, onStatus);
    engine = 'ffmpeg';
  }

  if (pcm.length < SAMPLE_RATE * 0.2) {
    throw new Error(
      'No se detectó audio válido en el archivo (o es demasiado corto).'
    );
  }

  const duration = pcm.length / SAMPLE_RATE;
  const waveformPeaks = extractWaveformPeaks(pcm, 72);

  return {
    pcm,
    meta: {
      fileName: file.name,
      fileSize: file.size,
      duration,
      engine,
      waveformPeaks,
    },
  };
}
