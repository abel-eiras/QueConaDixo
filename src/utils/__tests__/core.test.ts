import { describe, expect, it } from 'vitest';
import { createInteractiveDemo } from '../demoData';
import { clusterSpeakers } from '../diarization';
import { generateExtractiveSummary } from '../extractiveSummary';
import { buildSrtContent, formatSrtTimestamp } from '../srt';
import { encodeAudioSliceToWav } from '../wavEncoder';

describe('SRT formatting & unified export', () => {
  it('formats SRT timestamps with comma milliseconds', () => {
    expect(formatSrtTimestamp(0)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(65.42)).toBe('00:01:05,420');
    expect(formatSrtTimestamp(3661.005)).toBe('01:01:01,005');
  });

  it('produces unified SRT output with custom speaker names', () => {
    const demo = createInteractiveDemo();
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
});

describe('Speaker clustering & voice sample selection', () => {
  it('accurately separates 3 distinct voices in auto mode and picks audio samples', () => {
    const demo = createInteractiveDemo();
    const { segments, speakers } = clusterSpeakers(demo.segments, 'auto');

    expect(speakers.length).toBe(3);
    expect(segments.every((s) => s.speakerId !== null)).toBe(true);
    for (const sp of speakers) {
      expect(sp.samples.length).toBeGreaterThan(0);
      expect(sp.samples[0].text.length).toBeGreaterThan(10);
    }
  });

  it('respects explicit speaker count re-clustering', () => {
    const demo = createInteractiveDemo();
    const { speakers } = clusterSpeakers(demo.segments, 2);
    expect(speakers.length).toBe(2);
  });
});

describe('WAV audio clip encoder', () => {
  it('encodes a valid RIFF WAVE PCM blob for speaker sample playback', async () => {
    const pcm = new Float32Array(16000 * 3); // 3 seconds at 16kHz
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

describe('Extractive plain-text summary', () => {
  it('produces a plain-text summary without SRT timestamps in Galego and Español', () => {
    const demoGl = createInteractiveDemo('gl');
    const clusteredGl = clusterSpeakers(demoGl.segments, 'auto');
    const summaryGl = generateExtractiveSummary(
      clusteredGl.segments,
      clusteredGl.speakers,
      'gl'
    );
    expect(summaryGl.length).toBeGreaterThan(40);
    expect(summaryGl).not.toContain('-->');
    expect(summaryGl).toContain('RESUMO XERAL');
    expect(summaryGl).toContain('IDEAS CLAVE');

    const demoEs = createInteractiveDemo('es');
    const clusteredEs = clusterSpeakers(demoEs.segments, 'auto');
    const summaryEs = generateExtractiveSummary(
      clusteredEs.segments,
      clusteredEs.speakers,
      'es'
    );
    expect(summaryEs).not.toContain('-->');
    expect(summaryEs).toContain('RESUMEN GENERAL');
    expect(summaryEs).toContain('IDEAS CLAVE');
  });
});
