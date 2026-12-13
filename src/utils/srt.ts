import type { SpeakerProfile, TranscriptSegment } from '../types';

/**
 * Formats seconds into official SRT timestamp: HH:MM:SS,mmm
 */
export function formatSrtTimestamp(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const totalMs = Math.round(safe * 1000);
  const hours = Math.floor(totalMs / 3600000);
  const minutes = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;

  return (
    String(hours).padStart(2, '0') +
    ':' +
    String(minutes).padStart(2, '0') +
    ':' +
    String(secs).padStart(2, '0') +
    ',' +
    String(ms).padStart(3, '0')
  );
}

/**
 * Formats seconds into compact display clock: MM:SS or HH:MM:SS
 */
export function formatClock(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getSpeakerDisplayName(
  speakerId: string | null,
  speakers: SpeakerProfile[]
): string | null {
  if (!speakerId) return null;
  const profile = speakers.find((s) => s.id === speakerId);
  if (!profile) return null;
  return profile.customName.trim() || profile.defaultLabel;
}

/**
 * Builds the exact unified SRT-formatted output used identically for:
 * - Download .srt
 * - Download .txt (timestamps formatted like SRT)
 * - Copy to clipboard
 */
export function buildSrtContent(
  segments: TranscriptSegment[],
  speakers: SpeakerProfile[]
): string {
  const shouldIncludeSpeakers =
    speakers.length > 1 || speakers.some((s) => s.customName.trim().length > 0);

  const lines: string[] = [];

  segments.forEach((seg, index) => {
    const cleanText = seg.text.trim();
    if (!cleanText) return;

    const start = Math.max(0, seg.start);
    const end = Math.max(start + 0.1, seg.end);
    const speakerLabel = shouldIncludeSpeakers
      ? getSpeakerDisplayName(seg.speakerId, speakers)
      : null;

    const body = speakerLabel ? `[${speakerLabel}] ${cleanText}` : cleanText;

    lines.push(`${index + 1}`);
    lines.push(`${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(end)}`);
    lines.push(body);
    lines.push('');
  });

  return lines.join('\n').trim();
}

/**
 * Builds plain text (without timestamps) used as input for summarization.
 */
export function buildPlainTranscript(
  segments: TranscriptSegment[],
  speakers: SpeakerProfile[]
): string {
  const shouldIncludeSpeakers =
    speakers.length > 1 || speakers.some((s) => s.customName.trim().length > 0);

  const paragraphs: string[] = [];
  let currentSpeaker: string | null = null;
  let currentBuffer: string[] = [];

  const flush = () => {
    if (currentBuffer.length === 0) return;
    const joined = currentBuffer.join(' ').trim();
    if (!joined) return;
    if (shouldIncludeSpeakers && currentSpeaker) {
      paragraphs.push(`${currentSpeaker}: ${joined}`);
    } else {
      paragraphs.push(joined);
    }
    currentBuffer = [];
  };

  for (const seg of segments) {
    const text = seg.text.trim();
    if (!text) continue;
    const label = shouldIncludeSpeakers
      ? getSpeakerDisplayName(seg.speakerId, speakers)
      : null;

    if (label !== currentSpeaker) {
      flush();
      currentSpeaker = label;
    }
    currentBuffer.push(text);
  }
  flush();

  return paragraphs.join('\n\n');
}

/**
 * Collapses runaway Whisper repetition loops such as
 * "o que é o que é o que é..." or "no, no, no, no, no..." into a single clean phrase.
 */
export function sanitizeWhisperText(raw: string): string {
  let text = raw.replace(/\s+/g, ' ').trim();
  if (!text) return '';

  // Collapse repeated phrase/punctuated loops like "-Pero que... -Pero que... -Pero que..."
  text = text.replace(/(.{3,40}?)(?:\s+\1){2,}/giu, '$1');

  // Collapse any 1..6-word sequence repeated 3+ consecutive times ("o que é o que é o que é...")
  text = text.replace(
    /\b((?:[\p{L}\p{N}'-]+[\s,.;:!?-]*){1,6}?)(?:\s*\1){2,}/giu,
    '$1'
  );

  return text.replace(/\s+/g, ' ').trim();
}

export function getBaseFileName(fileName: string): string {
  const stripped = fileName.replace(/\.[^/.]+$/, '').trim();
  const safe = stripped
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '');
  return safe || 'transcripcion';
}

export function downloadTextFile(
  content: string,
  fileName: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
