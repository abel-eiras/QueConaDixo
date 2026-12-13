import { SAMPLE_RATE } from '../constants';
import type { UiLang } from '../i18n';
import type { DecodedAudioMeta, TranscriptSegment } from '../types';
import { extractWaveformPeaks } from './audioDecoder';

/**
 * Generates a realistic 3-speaker interactive demo (localized in Galego or Español)
 * with distinct synthesized audio clips so users can test voice playback, speaker renaming,
 * clustering, SRT/TXT export & summary immediately.
 */
export function createInteractiveDemo(uiLang: UiLang = 'gl'): {
  pcm: Float32Array;
  meta: DecodedAudioMeta;
  segments: TranscriptSegment[];
} {
  const makeEmbedding = (seedA: number, seedB: number, jitter: number): number[] => {
    const vec: number[] = [];
    for (let i = 0; i < 64; i++) {
      const base =
        Math.sin((i + 1) * seedA) * 0.7 +
        Math.cos((i + 2) * seedB) * 0.5 +
        Math.sin((i + 7) * jitter) * 0.08;
      vec.push(base);
    }
    return vec;
  };

  const scriptGl: Array<{
    start: number;
    end: number;
    voice: 0 | 1 | 2;
    text: string;
  }> = [
    {
      start: 0.4,
      end: 5.2,
      voice: 0,
      text: 'Boas tardes a todos, benvidos ao webinar de hoxe sobre ferramentas locais que non lle regalan os teus audios a ningunha nube.',
    },
    {
      start: 5.6,
      end: 10.4,
      voice: 1,
      text: 'Grazas por convidarnos! A verdade é que no grupo da familia mándanse notas de voz de corenta minutos coma se fosen podcasts.',
    },
    {
      start: 10.9,
      end: 16.0,
      voice: 2,
      text: 'Tal cal. E nas reunións gravadas do traballo só queres buscar unha frase concreta sen ter que tragar dúas horas de vídeo.',
    },
    {
      start: 16.5,
      end: 21.8,
      voice: 0,
      text: 'Pois o mellor de correr a IA directamente no navegador é que os teus vídeos familiares ou reunións confidenciais nunca saen do teu ordenador.',
    },
    {
      start: 22.3,
      end: 27.6,
      voice: 1,
      text: 'Ademais, cando detecta varias voces, escoitas un anaco de cada persoa, ponlle o seu nome real e descargas o SRT ou o TXT nun segundo.',
    },
    {
      start: 28.1,
      end: 33.4,
      voice: 2,
      text: 'E despois copias todo ao portapapeis nun clic para pegalo na túa IA favorita ou gardalo onde queiras.',
    },
  ];

  const scriptEs: Array<{
    start: number;
    end: number;
    voice: 0 | 1 | 2;
    text: string;
  }> = [
    {
      start: 0.4,
      end: 5.2,
      voice: 0,
      text: 'Buenas tardes a todos, bienvenidos al webinar de hoy sobre herramientas locales que no le regalan tus audios a ninguna nube.',
    },
    {
      start: 5.6,
      end: 10.4,
      voice: 1,
      text: '¡Gracias por invitarnos! La verdad es que en el grupo de la familia se mandan notas de voz de cuarenta minutos como si fueran podcasts.',
    },
    {
      start: 10.9,
      end: 16.0,
      voice: 2,
      text: 'Tal cual. Y en las reuniones grabadas del trabajo solo quieres buscar una frase concreta sin tener que tragarte dos horas de vídeo.',
    },
    {
      start: 16.5,
      end: 21.8,
      voice: 0,
      text: 'Pues lo mejor de correr la IA directamente en el navegador es que tus vídeos familiares o reuniones confidenciales nunca salen de tu ordenador.',
    },
    {
      start: 22.3,
      end: 27.6,
      voice: 1,
      text: 'Además, cuando detecta varias voces, escuchas un trocito de cada persona, le pones su nombre real y descargas el SRT o el TXT en un segundo.',
    },
    {
      start: 28.1,
      end: 33.4,
      voice: 2,
      text: 'Y después copias todo al portapapeles en un clic para pegarlo en tu IA favorita o guardarlo donde quieras.',
    },
  ];

  const script = uiLang === 'gl' ? scriptGl : scriptEs;

  const totalDuration = 34;
  const pcm = new Float32Array(totalDuration * SAMPLE_RATE);

  const voicePitch: Record<0 | 1 | 2, number[]> = {
    0: [155, 175, 162, 185],
    1: [245, 275, 260, 295],
    2: [200, 215, 192, 225],
  };

  for (const line of script) {
    const startIdx = Math.floor(line.start * SAMPLE_RATE);
    const endIdx = Math.min(pcm.length, Math.floor(line.end * SAMPLE_RATE));
    const freqs = voicePitch[line.voice];
    const len = endIdx - startIdx;

    for (let i = 0; i < len; i++) {
      const t = i / SAMPLE_RATE;
      const syllableIdx = Math.floor(t * 4.2) % freqs.length;
      const f0 = freqs[syllableIdx] * (1 + 0.03 * Math.sin(2 * Math.PI * 3.1 * t));
      const sylPhase = (t * 4.2) % 1;
      const env =
        Math.sin(Math.PI * Math.min(1, sylPhase * 1.15)) *
        Math.min(1, i / 1200) *
        Math.min(1, (len - i) / 1200);

      const wave =
        0.55 * Math.sin(2 * Math.PI * f0 * t) +
        0.28 * Math.sin(2 * Math.PI * f0 * 2 * t) +
        0.14 * Math.sin(2 * Math.PI * f0 * 3 * t);

      pcm[startIdx + i] = wave * env * 0.28;
    }
  }

  const voiceSeeds: Record<0 | 1 | 2, [number, number]> = {
    0: [1.3, 2.7],
    1: [4.9, 1.1],
    2: [2.2, 6.4],
  };

  const segments: TranscriptSegment[] = script.map((item, idx) => {
    const [a, b] = voiceSeeds[item.voice];
    return {
      id: `demo_${idx}`,
      start: item.start,
      end: item.end,
      text: item.text,
      speakerId: null,
      embedding: makeEmbedding(a, b, idx + 1.5),
    };
  });

  return {
    pcm,
    meta: {
      fileName:
        uiLang === 'gl'
          ? 'chapa_demo_3_voces.wav'
          : 'webinar_demo_3_voces.wav',
      fileSize: pcm.byteLength,
      duration: totalDuration,
      engine: 'demo',
      waveformPeaks: extractWaveformPeaks(pcm, 72),
    },
    segments,
  };
}
