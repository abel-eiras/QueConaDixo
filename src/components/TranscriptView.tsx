import { useMemo, useState } from 'react';
import {
  Check,
  Code,
  Copy,
  Download,
  FileText,
  List,
  Pause,
  Play,
  Search,
} from 'lucide-react';
import { UI_STRINGS, type UiLang, type UiMode } from '../i18n';
import type { SpeakerProfile, TranscriptSegment } from '../types';
import {
  buildSrtContent,
  downloadTextFile,
  formatClock,
  getBaseFileName,
} from '../utils/srt';

interface TranscriptViewProps {
  uiLang: UiLang;
  uiMode: UiMode;
  segments: TranscriptSegment[];
  speakers: SpeakerProfile[];
  fileName: string;
  activeClipKey: string | null;
  onPlaySegment: (clipKey: string, start: number, end: number) => void;
  onUpdateSegmentText: (segmentId: string, text: string) => void;
  onUpdateSegmentSpeaker: (segmentId: string, speakerId: string) => void;
}

export function TranscriptView({
  uiLang,
  uiMode,
  segments,
  speakers,
  fileName,
  activeClipKey,
  onPlaySegment,
  onUpdateSegmentText,
  onUpdateSegmentSpeaker,
}: TranscriptViewProps) {
  const t = UI_STRINGS[uiLang];
  const [viewMode, setViewMode] = useState<'interactive' | 'raw'>('interactive');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const effectiveViewMode = uiMode === 'lerdo' ? 'interactive' : viewMode;

  const srtContent = useMemo(
    () => buildSrtContent(segments, speakers),
    [segments, speakers]
  );

  const filteredSegments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return segments;
    return segments.filter((seg) => {
      const sp = speakers.find((s) => s.id === seg.speakerId);
      const spName = (sp?.customName || sp?.defaultLabel || '').toLowerCase();
      return seg.text.toLowerCase().includes(q) || spName.includes(q);
    });
  }, [segments, speakers, searchQuery]);

  const baseName = getBaseFileName(fileName);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(srtContent);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = srtContent;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadSrt = () => {
    downloadTextFile(
      srtContent,
      `${baseName}.srt`,
      'application/x-subrip;charset=utf-8'
    );
  };

  const handleDownloadTxt = () => {
    downloadTextFile(srtContent, `${baseName}_srt.txt`, 'text/plain;charset=utf-8');
  };

  const speakerMap = useMemo(() => {
    const map = new Map<string, SpeakerProfile>();
    speakers.forEach((s) => map.set(s.id, s));
    return map;
  }, [speakers]);

  const showSpeakerBadges =
    speakers.length > 1 || speakers.some((s) => s.customName.trim().length > 0);

  return (
    <section className="brut-card">
      <div className="brut-card-header header-yellow">
        <div className="brut-card-header-title">
          <span className="step-pill">04</span>
          <span>{t.transcriptTitle(segments.length)}</span>
        </div>
        {uiMode === 'pro' && (
          <span className="sticker sticker-dark">{t.transcriptBadge}</span>
        )}
      </div>

      {/* Prominent unified export bar (identical SRT content across all 3) */}
      <div className="export-bar">
        <div className="export-buttons">
          <button type="button" className="btn btn-yellow" onClick={handleCopy}>
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? t.copiedSrt : t.copySrt}
          </button>

          <button type="button" className="btn btn-mint" onClick={handleDownloadSrt}>
            <Download size={18} /> {t.downloadSrt}
          </button>

          <button type="button" className="btn btn-cobalt" onClick={handleDownloadTxt}>
            <FileText size={18} /> {t.downloadTxtSrt}
          </button>
        </div>

        <span className="export-note">{t.exportSameNote}</span>
      </div>

      {/* Search & (in PRO) raw SRT toggle */}
      <div className="transcript-tools">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            type="search"
            value={searchQuery}
            placeholder={t.searchPlaceholder}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {uiMode === 'pro' && (
          <div className="pill-bar" style={{ paddingTop: 0 }}>
            <button
              type="button"
              className={`pill-opt ${effectiveViewMode === 'interactive' ? 'active' : ''}`}
              onClick={() => setViewMode('interactive')}
            >
              <List size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              {t.viewInteractive}
            </button>
            <button
              type="button"
              className={`pill-opt ${effectiveViewMode === 'raw' ? 'active' : ''}`}
              onClick={() => setViewMode('raw')}
            >
              <Code size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              {t.viewRawSrt}
            </button>
          </div>
        )}
      </div>

      {effectiveViewMode === 'raw' ? (
        <pre className="raw-srt-pre">{srtContent}</pre>
      ) : (
        <div className="segment-list">
          {filteredSegments.length === 0 ? (
            <p style={{ textAlign: 'center', fontWeight: 700, padding: '24px 0' }}>
              {t.searchEmpty(searchQuery)}
            </p>
          ) : (
            filteredSegments.map((seg) => {
              const clipKey = `seg:${seg.id}`;
              const isPlaying = activeClipKey === clipKey;
              const sp = seg.speakerId ? speakerMap.get(seg.speakerId) : null;

              return (
                <div
                  key={seg.id}
                  className={`segment-row ${isPlaying ? 'playing' : ''}`}
                >
                  <div className="segment-left">
                    <button
                      type="button"
                      className="time-play-btn"
                      onClick={() => onPlaySegment(clipKey, seg.start, seg.end)}
                      title={t.playSegmentTitle}
                    >
                      {isPlaying ? (
                        <Pause size={12} />
                      ) : (
                        <Play size={12} fill="currentColor" />
                      )}
                      <span>{formatClock(seg.start)}</span>
                    </button>

                    {showSpeakerBadges &&
                      (uiMode === 'pro' ? (
                        <select
                          aria-label="Cambiar hablante"
                          className="speaker-inline-select"
                          value={seg.speakerId ?? speakers[0].id}
                          style={{
                            background: sp?.color ?? '#ffe500',
                            color: sp?.textColor ?? '#111111',
                          }}
                          onChange={(e) =>
                            onUpdateSegmentSpeaker(seg.id, e.target.value)
                          }
                        >
                          {speakers.map((opt) => (
                            <option
                              key={opt.id}
                              value={opt.id}
                              style={{ background: '#ffffff', color: '#111111' }}
                            >
                              {opt.customName.trim() || opt.defaultLabel}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span
                          className="speaker-inline-select"
                          style={{
                            background: sp?.color ?? '#ffe500',
                            color: sp?.textColor ?? '#111111',
                            cursor: 'default',
                          }}
                        >
                          {sp?.customName.trim() || sp?.defaultLabel}
                        </span>
                      ))}
                  </div>

                  <textarea
                    className="segment-text-edit"
                    rows={Math.max(1, Math.ceil(seg.text.length / 72))}
                    value={seg.text}
                    onChange={(e) => onUpdateSegmentText(seg.id, e.target.value)}
                    aria-label={`Texto ${formatClock(seg.start)}`}
                  />
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
