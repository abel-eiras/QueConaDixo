import { UI_STRINGS, type UiLang } from '../i18n';
import type { SpeakerProfile, TranscriptSegment } from '../types';
import { getSpeakerDisplayName } from './srt';

const STOPWORDS = new Set([
  // Spanish / Galician / Catalan / Portuguese
  'de', 'la', 'que', 'el', 'en', 'y', 'a', 'los', 'del', 'se', 'las', 'por', 'un',
  'para', 'con', 'no', 'una', 'su', 'al', 'lo', 'como', 'mas', 'pero', 'sus', 'le',
  'ya', 'o', 'este', 'si', 'porque', 'esta', 'entre', 'cuando', 'muy', 'sin', 'sobre',
  'tambien', 'me', 'hasta', 'hay', 'donde', 'quien', 'desde', 'todo', 'nos', 'durante',
  'todos', 'uno', 'les', 'ni', 'contra', 'otros', 'ese', 'eso', 'ante', 'ellos', 'e',
  'esto', 'mi', 'antes', 'algunos', 'unos', 'yo', 'otro', 'otras', 'otra', 'el', 'tanto',
  'esa', 'estos', 'mucho', 'quienes', 'nada', 'muchos', 'cual', 'poco', 'ella', 'estar',
  'estas', 'algunas', 'algo', 'nosotros', 'mi', 'mis', 'tu', 'te', 'ti', 'tus', 'ellas',
  'nosotras', 'vosotros', 'os', 'mio', 'tuyo', 'suyo', 'ser', 'son', 'fue', 'es', 'era',
  'bueno', 'pues', 'entonces', 'aqui', 'asi', 'bien', 'vale', 'claro', 'ahora', 'ver',
  'hacer', 'tiene', 'tienen', 'puede', 'pueden', 'vamos', 'creo', 'digo', 'sabes', 'osea',
  'dos', 'das', 'coa', 'dun', 'dunha', 'iso', 'isto', 'mais', 'tamén', 'non', 'eu', 'ti',
  // English
  'the', 'be', 'to', 'of', 'and', 'in', 'that', 'have', 'it', 'for', 'not', 'on', 'with',
  'he', 'as', 'you', 'do', 'at', 'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say',
  'her', 'she', 'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what',
  'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me', 'when', 'make',
  'can', 'like', 'time', 'just', 'know', 'take', 'into', 'your', 'good', 'some', 'could',
  'them', 'see', 'other', 'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over',
  'also', 'back', 'after', 'use', 'how', 'our', 'well', 'way', 'even', 'new', 'want',
  'because', 'any', 'these', 'give', 'most', 'are', 'was', 'were', 'been', 'has', 'had',
  'yeah', 'okay', 'um', 'uh', 'right', 'actually', 'really', 'going', 'think', 'very',
  // French / Italian / German basics
  'le', 'les', 'des', 'une', 'est', 'dans', 'pour', 'pas', 'plus', 'avec', 'sur', 'che',
  'per', 'una', 'sono', 'della', 'der', 'die', 'das', 'und', 'ist', 'ich', 'nicht', 'mit',
]);

function normalizeToken(word: string): string {
  return word
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function tokenize(text: string): string[] {
  const matches = text.match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  return matches
    .map(normalizeToken)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w) && !/^\d+$/.test(w));
}

interface CandidateSentence {
  index: number;
  text: string;
  speaker: string | null;
  tokens: string[];
}

/**
 * Generates a clean, zero-timestamp plain-text extractive summary directly in JS.
 * Works offline, instantly (<100ms), in any language, even for 1-hour webinars.
 */
export function generateExtractiveSummary(
  segments: TranscriptSegment[],
  speakers: SpeakerProfile[],
  uiLang: UiLang = 'gl'
): string {
  if (segments.length === 0) return '';
  const t = UI_STRINGS[uiLang];

  const showSpeakers =
    speakers.length > 1 || speakers.some((s) => s.customName.trim().length > 0);

  // Merge contiguous segments into clean sentences
  const sentences: CandidateSentence[] = [];
  let idx = 0;

  for (const seg of segments) {
    const clean = seg.text.replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    const speaker = showSpeakers
      ? getSpeakerDisplayName(seg.speakerId, speakers)
      : null;

    // Split long segments into individual sentences while preserving punctuation
    const parts = clean
      .split(/(?<=[.!?¿¡])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 24);

    if (parts.length === 0 && clean.length >= 16) {
      sentences.push({
        index: idx++,
        text: clean,
        speaker,
        tokens: tokenize(clean),
      });
    } else {
      for (const p of parts) {
        sentences.push({
          index: idx++,
          text: p,
          speaker,
          tokens: tokenize(p),
        });
      }
    }
  }

  if (sentences.length === 0) {
    return segments
      .map((s) => s.text.trim())
      .filter(Boolean)
      .join(' ');
  }

  // Compute corpus term frequencies & document frequencies (TF-IDF)
  const tf = new Map<string, number>();
  const df = new Map<string, number>();
  for (const s of sentences) {
    const unique = new Set(s.tokens);
    for (const t of s.tokens) {
      tf.set(t, (tf.get(t) ?? 0) + 1);
    }
    for (const t of unique) {
      df.set(t, (df.get(t) ?? 0) + 1);
    }
  }

  const totalDocs = sentences.length;
  const wordWeight = new Map<string, number>();
  for (const [term, count] of tf.entries()) {
    const docFreq = df.get(term) ?? 1;
    // Slight damping on words appearing in >50% of sentences
    const idf = Math.log(1 + totalDocs / docFreq);
    wordWeight.set(term, Math.sqrt(count) * idf);
  }

  // Extract top keywords / topics
  const topTerms = Array.from(tf.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => (wordWeight.get(b[0]) ?? 0) - (wordWeight.get(a[0]) ?? 0))
    .slice(0, 6)
    .map(([term]) => term);

  // Score each sentence by TF-IDF density + position boost (intro/outro) + length sweet spot
  const scored = sentences.map((s) => {
    if (s.tokens.length === 0) return { sentence: s, score: 0 };
    const uniqueTokens = Array.from(new Set(s.tokens));
    let sum = 0;
    for (const t of uniqueTokens) {
      sum += wordWeight.get(t) ?? 0;
    }
    const density = sum / Math.pow(s.tokens.length + 3, 0.6);

    // Subtle boost for beginning & conclusion of webinars/voice notes
    const relPos = s.index / Math.max(1, totalDocs - 1);
    const posBoost = relPos < 0.1 || relPos > 0.88 ? 1.15 : 1.0;

    // Penalize very short fragments or overly sprawling run-on blocks
    const charLen = s.text.length;
    const lenFactor =
      charLen >= 50 && charLen <= 240
        ? 1.0
        : charLen < 50
          ? 0.72
          : Math.max(0.65, 240 / charLen);

    return {
      sentence: s,
      score: density * posBoost * lenFactor,
    };
  });

  // Decide how many key points to extract based on transcript length
  const targetCount = Math.min(
    10,
    Math.max(3, Math.round(Math.sqrt(sentences.length) * 0.95))
  );

  // MMR-like greedy selection to avoid redundant / near-duplicate sentences
  const sortedByScore = [...scored].sort((a, b) => b.score - a.score);
  const selected: CandidateSentence[] = [];
  const selectedSets: Set<string>[] = [];

  for (const item of sortedByScore) {
    if (selected.length >= targetCount) break;
    const candSet = new Set(item.sentence.tokens);
    let redundant = false;
    for (const prevSet of selectedSets) {
      let overlap = 0;
      for (const t of candSet) {
        if (prevSet.has(t)) overlap++;
      }
      const jaccard =
        overlap / Math.max(1, candSet.size + prevSet.size - overlap);
      if (jaccard > 0.45) {
        redundant = true;
        break;
      }
    }
    if (!redundant) {
      selected.push(item.sentence);
      selectedSets.push(candSet);
    }
  }

  // Restore chronological order
  selected.sort((a, b) => a.index - b.index);

  const lines: string[] = [];
  lines.push(t.sumHeadingGeneral);
  lines.push('');

  if (topTerms.length > 0) {
    lines.push(`${t.sumTopicsPrefix}: ${topTerms.join(', ')}.`);
    lines.push('');
  }

  if (showSpeakers && speakers.length > 1) {
    const totalSec = speakers.reduce((acc, sp) => acc + sp.totalDuration, 0);
    const breakdown = speakers
      .map((sp) => {
        const name = sp.customName.trim() || sp.defaultLabel;
        const pct =
          totalSec > 0 ? Math.round((sp.totalDuration / totalSec) * 100) : 0;
        return `${name} (${pct}%)`;
      })
      .join(' · ');
    lines.push(`${t.sumSpeakersPrefix}: ${breakdown}.`);
    lines.push('');
  }

  lines.push(t.sumHeadingKeyPoints);
  lines.push('');
  for (const s of selected) {
    const prefix = s.speaker ? `${s.speaker}: ` : '';
    const cleaned = s.text.endsWith('.') || s.text.endsWith('!') || s.text.endsWith('?')
      ? s.text
      : `${s.text}.`;
    lines.push(`- ${prefix}${cleaned}`);
  }

  return lines.join('\n').trim();
}
