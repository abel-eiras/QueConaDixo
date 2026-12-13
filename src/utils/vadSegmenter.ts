import { SAMPLE_RATE } from '../constants';

export interface SpeechChunk {
  startSec: number;
  endSec: number;
}

/**
 * Fast, zero-dependency adaptive energy VAD & pause segmenter for fine-tuned
 * models trained without timestamp tokens (like proxectonos/whisper-large-v3-turbo-gl-v1.0).
 * Splits long recordings cleanly on natural speech pauses into 4s–14s SRT utterances.
 */
export function segmentSpeechByPauses(
  pcm: Float32Array,
  sampleRate = SAMPLE_RATE,
  options?: {
    minChunkSec?: number;
    idealMaxSec?: number;
    hardMaxSec?: number;
    minPauseSec?: number;
  }
): SpeechChunk[] {
  const totalSec = pcm.length / sampleRate;
  if (totalSec <= 0.2) return [];

  const minChunkSec = options?.minChunkSec ?? 3.0;
  const idealMaxSec = options?.idealMaxSec ?? 10.0;
  const hardMaxSec = options?.hardMaxSec ?? 14.0;
  const minPauseSec = options?.minPauseSec ?? 0.45;

  const frameSec = 0.02;
  const frameSamples = Math.max(1, Math.floor(sampleRate * frameSec));
  const frameCount = Math.floor(pcm.length / frameSamples);
  if (frameCount === 0) return [{ startSec: 0, endSec: totalSec }];

  const energies = new Float32Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    const start = f * frameSamples;
    const end = Math.min(pcm.length, start + frameSamples);
    let sumSq = 0;
    for (let i = start; i < end; i += 2) {
      const v = pcm[i];
      sumSq += v * v;
    }
    energies[f] = Math.sqrt(sumSq / Math.max(1, (end - start) / 2));
  }

  const sampleStep = Math.max(1, Math.floor(frameCount / 4000));
  const sampled: number[] = [];
  for (let i = 0; i < frameCount; i += sampleStep) {
    sampled.push(energies[i]);
  }
  sampled.sort((a, b) => a - b);

  const p20 = sampled[Math.floor(sampled.length * 0.2)] ?? 0.002;
  const p85 = sampled[Math.floor(sampled.length * 0.85)] ?? 0.05;

  if (p85 < 0.0015) return [];

  const threshold = Math.max(
    0.004,
    Math.min(p85 * 0.35, p20 * 2.4 + 0.0025)
  );

  const isSpeech = new Uint8Array(frameCount);
  for (let f = 0; f < frameCount; f++) {
    isSpeech[f] = energies[f] >= threshold ? 1 : 0;
  }

  const maxBridgeFrames = Math.floor(minPauseSec / frameSec);
  let silentRun = 0;
  let seenSpeech = false;
  for (let f = 0; f < frameCount; f++) {
    if (isSpeech[f]) {
      if (seenSpeech && silentRun > 0 && silentRun <= maxBridgeFrames) {
        for (let b = f - silentRun; b < f; b++) {
          isSpeech[b] = 1;
        }
      }
      silentRun = 0;
      seenSpeech = true;
    } else {
      silentRun++;
    }
  }

  const rawIslands: SpeechChunk[] = [];
  let inSpeech = false;
  let islandStart = 0;

  for (let f = 0; f < frameCount; f++) {
    if (isSpeech[f] && !inSpeech) {
      inSpeech = true;
      islandStart = f;
    } else if (!isSpeech[f] && inSpeech) {
      inSpeech = false;
      const startSec = Math.max(0, islandStart * frameSec - 0.12);
      const endSec = Math.min(totalSec, f * frameSec + 0.12);
      if (endSec - startSec >= 0.35) {
        rawIslands.push({ startSec, endSec });
      }
    }
  }
  if (inSpeech) {
    const startSec = Math.max(0, islandStart * frameSec - 0.12);
    if (totalSec - startSec >= 0.35) {
      rawIslands.push({ startSec, endSec: totalSec });
    }
  }

  if (rawIslands.length === 0) {
    const fallback: SpeechChunk[] = [];
    for (let t = 0; t < totalSec; t += idealMaxSec) {
      fallback.push({
        startSec: Number(t.toFixed(2)),
        endSec: Number(Math.min(totalSec, t + idealMaxSec).toFixed(2)),
      });
    }
    return fallback;
  }

  const merged: SpeechChunk[] = [];
  for (const island of rawIslands) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      island.startSec - prev.endSec < 1.0 &&
      (prev.endSec - prev.startSec < minChunkSec ||
        island.endSec - prev.startSec <= idealMaxSec)
    ) {
      prev.endSec = island.endSec;
    } else {
      merged.push({ ...island });
    }
  }

  const finalChunks: SpeechChunk[] = [];
  for (const chunk of merged) {
    let curStart = chunk.startSec;
    while (chunk.endSec - curStart > hardMaxSec) {
      const searchFrom = Math.floor((curStart + idealMaxSec * 0.65) / frameSec);
      const searchTo = Math.min(
        frameCount - 1,
        Math.floor((curStart + hardMaxSec) / frameSec)
      );

      let bestFrame = Math.floor((curStart + idealMaxSec) / frameSec);
      let bestEnergy = Infinity;

      for (let f = Math.max(0, searchFrom); f <= searchTo; f++) {
        let localSum = 0;
        let cnt = 0;
        for (let k = Math.max(0, f - 2); k <= Math.min(frameCount - 1, f + 2); k++) {
          localSum += energies[k];
          cnt++;
        }
        const avg = localSum / Math.max(1, cnt);
        if (avg < bestEnergy) {
          bestEnergy = avg;
          bestFrame = f;
        }
      }

      const splitSec = Math.max(
        curStart + minChunkSec,
        Math.min(chunk.endSec - 0.5, bestFrame * frameSec)
      );
      finalChunks.push({
        startSec: Number(curStart.toFixed(2)),
        endSec: Number(splitSec.toFixed(2)),
      });
      curStart = splitSec;
    }

    if (chunk.endSec - curStart >= 0.3) {
      finalChunks.push({
        startSec: Number(curStart.toFixed(2)),
        endSec: Number(chunk.endSec.toFixed(2)),
      });
    }
  }

  return finalChunks;
}
