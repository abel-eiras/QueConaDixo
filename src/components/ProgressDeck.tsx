import { useEffect, useState } from 'react';
import { Radio, Square } from 'lucide-react';
import { UI_STRINGS, type UiLang } from '../i18n';
import type { AppStage, TranscriptSegment } from '../types';
import { formatClock } from '../utils/srt';

interface ProgressDeckProps {
  uiLang: UiLang;
  stage: AppStage;
  percent: number;
  message: string;
  detail: string;
  liveSegments: TranscriptSegment[];
  onCancel: () => void;
}

export function ProgressDeck({
  uiLang,
  stage,
  percent,
  message,
  detail,
  liveSegments,
  onCancel,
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

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.85rem',
              color: '#fff7e4',
              opacity: 0.85,
            }}
          >
            ⏱ {formatClock(elapsedSec)}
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
