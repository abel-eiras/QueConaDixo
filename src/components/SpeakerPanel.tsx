import { useState } from 'react';
import { Pause, Play, RefreshCw, Users, Volume2 } from 'lucide-react';
import { UI_STRINGS, type UiLang, type UiMode } from '../i18n';
import type { SpeakerProfile } from '../types';
import type { SpeakerCountTarget } from '../utils/diarization';
import { formatClock } from '../utils/srt';

interface SpeakerPanelProps {
  uiLang: UiLang;
  uiMode: UiMode;
  speakers: SpeakerProfile[];
  hasEmbeddings: boolean;
  speakerTarget: SpeakerCountTarget;
  activeClipKey: string | null;
  onRenameSpeaker: (speakerId: string, name: string) => void;
  onPlayClip: (clipKey: string, start: number, end: number) => void;
  onRecluster: (target: SpeakerCountTarget) => void;
}

const RECLUSTER_OPTIONS: Array<{ value: SpeakerCountTarget; label: string }> = [
  { value: 'auto', label: 'AUTO' },
  { value: 1, label: '1' },
  { value: 2, label: '2' },
  { value: 3, label: '3' },
  { value: 4, label: '4' },
  { value: 5, label: '5' },
  { value: 6, label: '6' },
];

export function SpeakerPanel({
  uiLang,
  uiMode,
  speakers,
  hasEmbeddings,
  speakerTarget,
  activeClipKey,
  onRenameSpeaker,
  onPlayClip,
  onRecluster,
}: SpeakerPanelProps) {
  const t = UI_STRINGS[uiLang];
  const [sampleCursor, setSampleCursor] = useState<Record<string, number>>({});

  // In LERDO mode, if only 1 voice was detected, no need to clutter with a speaker naming box
  if (speakers.length === 0) return null;
  if (uiMode === 'lerdo' && speakers.length === 1) return null;

  const totalDuration = speakers.reduce((acc, s) => acc + s.totalDuration, 0);

  return (
    <section className="brut-card">
      <div className="brut-card-header header-pink">
        <div className="brut-card-header-title">
          <span className="step-pill">03</span>
          <span>
            <Users size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            {t.speakersTitle(speakers.length)}
          </span>
        </div>

        {uiMode === 'pro' && hasEmbeddings && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            >
              {t.reclusterLabel}
            </span>
            <div className="pill-bar" style={{ paddingTop: 0 }}>
              {RECLUSTER_OPTIONS.map((opt) => (
                <button
                  key={String(opt.value)}
                  type="button"
                  className={`pill-opt ${speakerTarget === opt.value ? 'active' : ''}`}
                  onClick={() => onRecluster(opt.value)}
                  title={t.reclusterTitle}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="brut-card-body">
        <p style={{ margin: '0 0 16px', fontWeight: 500, fontSize: '0.94rem' }}>
          {t.speakersIntro}
        </p>

        <div className="speaker-grid">
          {speakers.map((speaker) => {
            const idx = sampleCursor[speaker.id] ?? 0;
            const safeIdx =
              speaker.samples.length > 0 ? idx % speaker.samples.length : 0;
            const sample = speaker.samples[safeIdx];
            const clipKey = sample
              ? `speaker:${speaker.id}:${sample.segmentId}`
              : '';
            const isPlaying = Boolean(clipKey && activeClipKey === clipKey);
            const sharePct =
              totalDuration > 0
                ? Math.round((speaker.totalDuration / totalDuration) * 100)
                : 0;

            return (
              <article key={speaker.id} className="speaker-card">
                <div
                  className="speaker-card-head"
                  style={{
                    background: speaker.color,
                    color: speaker.textColor,
                  }}
                >
                  <span className="speaker-tag">
                    {speaker.customName.trim() || speaker.defaultLabel}
                  </span>
                  <span className="speaker-stats">
                    {formatClock(speaker.totalDuration)} · {sharePct}%
                  </span>
                </div>

                <div className="speaker-card-body">
                  <div>
                    <label
                      htmlFor={`name-${speaker.id}`}
                      className="field-label"
                      style={{ display: 'block', marginBottom: 5 }}
                    >
                      {t.speakerNameLabel(speaker.defaultLabel)}
                    </label>
                    <input
                      id={`name-${speaker.id}`}
                      type="text"
                      className="speaker-name-input"
                      value={speaker.customName}
                      placeholder={t.speakerNamePlaceholder}
                      onChange={(e) => onRenameSpeaker(speaker.id, e.target.value)}
                    />
                  </div>

                  {sample && (
                    <div className="sample-box">
                      <div className="sample-controls">
                        <button
                          type="button"
                          className={`btn btn-sm ${isPlaying ? 'btn-coral' : 'btn-yellow'}`}
                          onClick={() =>
                            onPlayClip(clipKey, sample.start, sample.end)
                          }
                        >
                          {isPlaying ? (
                            <>
                              <Pause size={14} /> {t.pauseVoice}
                              <span className="eq-bars" aria-hidden="true">
                                <span className="eq-bar" />
                                <span className="eq-bar" />
                                <span className="eq-bar" />
                              </span>
                            </>
                          ) : (
                            <>
                              <Play size={14} fill="currentColor" /> {t.listenVoice}
                            </>
                          )}
                        </button>

                        {speaker.samples.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() =>
                              setSampleCursor((prev) => ({
                                ...prev,
                                [speaker.id]: (prev[speaker.id] ?? 0) + 1,
                              }))
                            }
                            title={t.anotherClipTitle}
                          >
                            <RefreshCw size={13} /> {t.anotherClip}
                          </button>
                        )}
                      </div>

                      <div className="sample-time">
                        <Volume2
                          size={13}
                          style={{ verticalAlign: '-2px', marginRight: 4 }}
                        />
                        {t.sampleLabel(safeIdx + 1, speaker.samples.length)} ·{' '}
                        {formatClock(sample.start)} – {formatClock(sample.end)}
                      </div>

                      <p className="sample-quote">«{sample.text}»</p>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
