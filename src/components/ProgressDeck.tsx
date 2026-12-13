import { useEffect, useState } from 'react';
import { Radio, RotateCcw, Square } from 'lucide-react';
import { UI_STRINGS, type UiLang } from '../i18n';
import type { AppStage, TranscriptSegment } from '../types';
import { formatClock } from '../utils/srt';

interface ProgressDeckProps {
  uiLang: UiLang;
  stage: AppStage;
  percent: number;
  message: string;
  detail: string;
  etaSeconds: number | null;
  stalledWarning: boolean;
  liveSegments: TranscriptSegment[];
  onCancel: () => void;
  onFallbackFastCpu: () => void;
}

export function ProgressDeck({
  uiLang,
  stage,
  percent,
  message,
  detail,
  etaSeconds,
  stalledWarning,
  liveSegments,
  onCancel,
  onFallbackFastCpu,
}: ProgressDeckProps) {
  const t = UI_STRINGS[uiLang];
  const safePercent = Math.max(2, Math.min(100, Math.round(percent)));
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const stageLabels: Record<string, string> = {
    decoding: t.stageDecoding,
    'loading-model': t.stageLoading,
    transcribing: t.stageTranscribing,
    diarizing: t.stageDiarizing,
  };

  return (
    <section className="progress-deck" aria-live="polite">
      <div className="progress-top">
        <div className="progress-title">
          <Radio size={20} />
          <span>{stageLabels[stage] ?? t.stageDefault}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.84rem',
              color: '#fff7e4',
              opacity: 0.9,
            }}
          >
            ⏱ {formatClock(elapsedSec)}
            {etaSeconds !== null && etaSeconds > 0
              ? ` · ${t.etaRemaining(formatClock(etaSeconds))}`
              : ''}
          </span>
          <span className="progress-percent">{safePercent}%</span>
          <button
            type="button"
            className="btn btn-sm btn-coral"
            onClick={onCancel}
          >
            <Square size={12} fill="currentColor" /> {t.cancelBtn}
          </button>
        </div>
      </div>

      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${safePercent}%` }} />
      </div>

      <div className="progress-detail">
        <strong>{message}</strong>
        {detail ? ` — ${detail}` : ''}
      </div>

      {stalledWarning && (
        <div
          style={{
            marginBottom: 12,
            padding: '10px 12px',
            background: '#ff9900',
            color: '#111111',
            border: '2px solid #fff7e4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            fontWeight: 700,
            fontSize: '0.84rem',
          }}
        >
          <span>{t.stallRescueHint}</span>
          <button
            type="button"
            className="btn btn-sm btn-yellow"
            onClick={onFallbackFastCpu}
          >
            <RotateCcw size={13} /> {t.stallRescueBtn}
          </button>
        </div>
      )}

      {liveSegments.length > 0 && (
        <div className="live-stream-box">
          {liveSegments.map((seg) => (
            <div key={seg.id} className="live-line">
              <span className="live-time">[{formatClock(seg.start)}]</span>
              <span>{seg.text}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
