import { describe, expect, it } from 'vitest';
import { createInteractiveDemo } from '../demoData';
import { clusterSpeakers } from '../diarization';
import { buildSrtContent, formatSrtTimestamp, sanitizeWhisperText } from '../srt';
import { segmentSpeechByPauses } from '../vadSegmenter';
import { encodeAudioSliceToWav } from '../wavEncoder';

describe('SRT formatting & unified export', () => {
  it('formats SRT timestamps with comma milliseconds', () => {
    expect(formatSrtTimestamp(0)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(65.42)).toBe('00:01:05,420');
    expect(formatSrtTimestamp(3661.005)).toBe('01:01:01,005');
  });

  it('produces unified SRT output with custom speaker names', () => {
    const demo = createInteractiveDemo('gl');
    const { segments, speakers } = clusterSpeakers(demo.segments, 3, {
      speaker_0: 'Ana',
      speaker_1: 'Carlos',
      speaker_2: 'Lucía',
    });

    const srt = buildSrtContent(segments, speakers);
    expect(srt).toContain('1\n00:00:00,400 --> 00:00:05,200\n[Ana] ');
    expect(srt).toContain('[Carlos] ');
    expect(srt).toContain('[Lucía] ');
  });

  it('collapses runaway Whisper repetition loops', () => {
    const looped =
      'e a contorna, o que é o que é o que é o que é o que é o que é';
    const cleaned = sanitizeWhisperText(looped);
    expect(cleaned.length).toBeLessThan(35);
    expect(cleaned).toContain('o que é');

    const repeatedDash =
      '-Pero que... -Pero que... -Pero que... -Pero que... -Pero que...';
    expect(sanitizeWhisperText(repeatedDash)).toBe('-Pero que...');
  });
});

describe('Speaker clustering & voice sample selection', () => {
  it('accurately separates 3 distinct voices in auto mode and picks audio samples', () => {
    const demo = createInteractiveDemo('gl');
    const { segments, speakers } = clusterSpeakers(demo.segments, 'auto');

    expect(speakers.length).toBe(3);
    expect(segments.every((s) => s.speakerId !== null)).toBe(true);
    for (const sp of speakers) {
      expect(sp.samples.length).toBeGreaterThan(0);
      expect(sp.samples[0].text.length).toBeGreaterThan(10);
    }
  });

  it('respects explicit speaker count re-clustering', () => {
    const demo = createInteractiveDemo('es');
    const { speakers } = clusterSpeakers(demo.segments, 2);
    expect(speakers.length).toBe(2);
  });
});

describe('WAV audio clip encoder', () => {
  it('encodes a valid RIFF WAVE PCM blob for speaker sample playback', async () => {
    const pcm = new Float32Array(16000 * 3);
    pcm.fill(0.25);

    const blob = encodeAudioSliceToWav(pcm, 0.5, 2.0);
    expect(blob.type).toBe('audio/wav');

    const buf = await blob.arrayBuffer();
    const view = new DataView(buf);
    const riff = String.fromCharCode(
      view.getUint8(0),
      view.getUint8(1),
      view.getUint8(2),
      view.getUint8(3)
    );
    const wave = String.fromCharCode(
      view.getUint8(8),
      view.getUint8(9),
      view.getUint8(10),
      view.getUint8(11)
    );
    expect(riff).toBe('RIFF');
    expect(wave).toBe('WAVE');
    expect(buf.byteLength).toBeGreaterThan(44);
  });
});

describe('Pause-based VAD speech segmenter', () => {
  it('splits speech utterances separated by pauses cleanly', () => {
    const demo = createInteractiveDemo('gl');
    const chunks = segmentSpeechByPauses(demo.pcm);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const c of chunks) {
      expect(c.endSec).toBeGreaterThan(c.startSec);
      expect(c.endSec - c.startSec).toBeLessThanOrEqual(16.5);
    }
  });
});
