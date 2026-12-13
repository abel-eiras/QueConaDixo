import { SAMPLE_RATE } from '../constants';

/**
 * Encodes a slice [startSec, endSec] of mono 16kHz Float32Array PCM audio
 * into a standard 16-bit PCM WAV Blob so the browser can play it natively
 * inside any speaker card or transcript line.
 */
export function encodeAudioSliceToWav(
  pcm: Float32Array,
  startSec: number,
  endSec: number,
  sampleRate = SAMPLE_RATE,
  paddingSec = 0.15
): Blob {
  const paddedStart = Math.max(0, startSec - paddingSec);
  const paddedEnd = Math.min(pcm.length / sampleRate, endSec + paddingSec);

  const startIdx = Math.max(0, Math.floor(paddedStart * sampleRate));
  const endIdx = Math.min(pcm.length, Math.max(startIdx + Math.floor(sampleRate * 0.4), Math.ceil(paddedEnd * sampleRate)));
  const sampleCount = Math.max(0, endIdx - startIdx);

  const buffer = new ArrayBuffer(44 + sampleCount * 2);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + sampleCount * 2, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, sampleCount * 2, true);

  let offset = 44;
  for (let i = startIdx; i < endIdx; i++) {
    const sample = Math.max(-1, Math.min(1, pcm[i] ?? 0));
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function writeAscii(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
