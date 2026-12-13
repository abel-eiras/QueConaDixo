import { AlertTriangle, Check, Play, Smartphone, Users } from 'lucide-react';
import { LANGUAGE_OPTIONS, MODEL_OPTIONS, NOS_GALICIAN_MODEL_ID } from '../constants';
import { UI_STRINGS, type UiLang, type UiMode } from '../i18n';
import type { ComputeBackend, ModelId } from '../types';
import type { SpeakerCountTarget } from '../utils/diarization';

interface ConfigPanelProps {
  uiLang: UiLang;
  uiMode: UiMode;
  language: string;
  modelId: ModelId;
  preferredBackend: ComputeBackend;
  enableDiarization: boolean;
  speakerTarget: SpeakerCountTarget;
  canStart: boolean;
  isBusy: boolean;
  hasWebGPU: boolean | null;
  isMobile: boolean;
  onLanguageChange: (lang: string) => void;
  onModelChange: (model: ModelId) => void;
  onBackendChange: (backend: ComputeBackend) => void;
  onToggleDiarization: (val: boolean) => void;
  onSpeakerTargetChange: (val: SpeakerCountTarget) => void;
  onSwitchToPro: () => void;
  onStart: () => void;
}

export function ConfigPanel({
  uiLang,
  uiMode,
  language,
  modelId,
  preferredBackend,
  enableDiarization,
  speakerTarget,
  canStart,
  isBusy,
  hasWebGPU,
  isMobile,
  onLanguageChange,
  onModelChange,
  onBackendChange,
  onToggleDiarization,
  onSpeakerTargetChange,
  onSwitchToPro,
  onStart,
}: ConfigPanelProps) {
  const t = UI_STRINGS[uiLang];

  // ========================================================
  // LERDO MODE (Light / Zero-friction)
  // ========================================================
  if (uiMode === 'lerdo') {
    return (
      <section className="brut-card">
        <div className="brut-card-header header-mint">
          <div className="brut-card-header-title">
            <span className="step-pill">02</span>
            <span>{t.lerdoHeader}</span>
          </div>
          <span className="sticker sticker-yellow">{t.lerdoBadge}</span>
        </div>

        <div className="brut-card-body">
          {isMobile && (
            <div className="mobile-notice" role="note">
              <Smartphone size={22} strokeWidth={2.5} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div className="mobile-notice-title">{t.mobileNoticeTitle}</div>
                <div className="mobile-notice-body">{t.mobileNoticeBody}</div>
              </div>
            </div>
          )}

          <p style={{ margin: '0 0 16px', fontWeight: 500, fontSize: '0.96rem' }}>
            {isMobile ? t.lerdoIntroMobile : t.lerdoIntro}
          </p>

          <div className="field-group" style={{ marginBottom: 16 }}>
            <label htmlFor="lerdo-language-select" className="field-label">
              {t.audioLangLabel}
            </label>
            <select
              id="lerdo-language-select"
              className="brut-select"
              value={language}
              disabled={isBusy}
              onChange={(e) => onLanguageChange(e.target.value)}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.flag} {opt.label}
                </option>
              ))}
            </select>
            {!isMobile && language === 'galician' && (
              <div style={{ marginTop: 4 }}>
                <span className="sticker sticker-cobalt">
                  🌊 MOTOR ACTIVO: PROXECTO NÓS (GALEGO NATIVO)
                </span>
              </div>
            )}
          </div>

          <div style={{ marginBottom: 20 }}>
            <div
              className={`brut-check-card ${enableDiarization ? 'checked-voices' : ''}`}
            >
              <div
                role="checkbox"
                tabIndex={0}
                aria-checked={enableDiarization}
                className="check-row"
                onClick={() => !isBusy && onToggleDiarization(!enableDiarization)}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isBusy) {
                    e.preventDefault();
                    onToggleDiarization(!enableDiarization);
                  }
                }}
              >
                <div className={`check-box ${enableDiarization ? 'on' : ''}`}>
                  {enableDiarization && <Check size={18} strokeWidth={3.5} />}
                </div>
                <div>
                  <div className="check-title">
                    <Users
                      size={15}
                      style={{ verticalAlign: '-2px', marginRight: 5 }}
                    />
                    {t.lerdoVoicesTitle}
                  </div>
                  <div className="check-sub">{t.lerdoVoicesSub}</div>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-mega btn-coral"
            disabled={!canStart || isBusy}
            onClick={onStart}
          >
            <Play size={22} fill="currentColor" />
            {isBusy ? t.lerdoCtaBusy : t.lerdoCta}
          </button>

          <p className="lerdo-hint-link">
            <button type="button" onClick={onSwitchToPro}>
              {t.lerdoSwitchToPro}
            </button>
          </p>
        </div>
      </section>
    );
  }

  // ========================================================
  // PRO MODE (Full control cockpit)
  // ========================================================
  const speakerTargets: Array<{ value: SpeakerCountTarget; label: string }> = [
    { value: 'auto', label: t.speakerTargetAuto },
    { value: 2, label: t.speakerTargetN(2) },
    { value: 3, label: t.speakerTargetN(3) },
    { value: 4, label: t.speakerTargetN(4) },
    { value: 5, label: t.speakerTargetN(5) },
  ];

  return (
    <section className="brut-card">
      <div className="brut-card-header header-mint">
        <div className="brut-card-header-title">
          <span className="step-pill">02</span>
          <span>{t.proHeader}</span>
        </div>
        <span className="sticker">{t.proBadge}</span>
      </div>

      <div className="brut-card-body">
        {isMobile && (
          <div className="mobile-notice" role="note">
            <Smartphone size={22} strokeWidth={2.5} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div className="mobile-notice-title">{t.mobileNoticeTitle}</div>
              <div className="mobile-notice-body">{t.mobileNoticeBody}</div>
            </div>
          </div>
        )}

        <div className="config-grid">
          <div className="field-group">
            <label htmlFor="language-select" className="field-label">
              {t.audioLangLabel}
            </label>
            <select
              id="language-select"
              className="brut-select"
              value={language}
              disabled={isBusy}
              onChange={(e) => onLanguageChange(e.target.value)}
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.flag} {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field-group">
            <span className="field-label">{t.backendLabel}</span>
            <div className="pill-bar" style={{ paddingTop: 0 }}>
              <button
                type="button"
                disabled={isBusy}
                className={`pill-opt ${preferredBackend === 'auto' ? 'active' : ''}`}
                onClick={() => onBackendChange('auto')}
              >
                {t.backendAuto}
              </button>
              <button
                type="button"
                disabled={isBusy}
                className={`pill-opt ${preferredBackend === 'wasm' ? 'active' : ''}`}
                onClick={() => onBackendChange('wasm')}
              >
                {t.backendWasm}
              </button>
              {hasWebGPU && (
                <button
                  type="button"
                  disabled={isBusy}
                  className={`pill-opt ${preferredBackend === 'webgpu' ? 'active' : ''}`}
                  onClick={() => onBackendChange('webgpu')}
                >
                  {t.backendWebGpu}
                </button>
              )}
            </div>
            <div
              style={{
                padding: '8px 11px',
                border: '2px solid #111',
                background: '#fff7e4',
                fontSize: '0.82rem',
                fontWeight: 500,
              }}
            >
              {hasWebGPU && !isMobile ? t.tipWebGpu : t.tipCpu}
            </div>
          </div>
        </div>

        <div className="field-group" style={{ marginBottom: 14 }}>
          <span className="field-label">{t.modelSectionLabel}</span>
          <div className="model-grid">
            {MODEL_OPTIONS.filter(
              (m) => m.id !== NOS_GALICIAN_MODEL_ID || language === 'galician'
            ).map((m) => {
              const active = m.id === modelId;
              const copy = t.models[m.id];
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={isBusy}
                  className={`model-tile ${active ? 'active' : ''}`}
                  onClick={() => onModelChange(m.id)}
                >
                  <div className="model-tile-top">
                    <span className="model-name">{copy.name}</span>
                    <span className="model-size">{m.sizeLabel}</span>
                  </div>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: active ? '#111' : '#2d5bff',
                    }}
                  >
                    {copy.badge}
                  </span>
                  <p className="model-desc">{copy.description}</p>
                </button>
              );
            })}
          </div>

          {language === 'galician' && modelId !== NOS_GALICIAN_MODEL_ID && (
            <div
              className="mobile-notice"
              role="alert"
              style={{ marginTop: 4, marginBottom: 6, background: '#ff4d2e', color: '#ffffff' }}
            >
              <AlertTriangle size={22} strokeWidth={2.5} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div className="mobile-notice-title">{t.galicianModelWarningTitle}</div>
                <div className="mobile-notice-body">{t.galicianModelWarningBody}</div>
              </div>
            </div>
          )}
        </div>

        <div style={{ marginBottom: 20 }}>
          <div
            className={`brut-check-card ${enableDiarization ? 'checked-voices' : ''}`}
          >
            <div
              role="checkbox"
              tabIndex={0}
              aria-checked={enableDiarization}
              className="check-row"
              onClick={() => !isBusy && onToggleDiarization(!enableDiarization)}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isBusy) {
                  e.preventDefault();
                  onToggleDiarization(!enableDiarization);
                }
              }}
            >
              <div className={`check-box ${enableDiarization ? 'on' : ''}`}>
                {enableDiarization && <Check size={18} strokeWidth={3.5} />}
              </div>
              <div>
                <div className="check-title">
                  <Users
                    size={15}
                    style={{ verticalAlign: '-2px', marginRight: 5 }}
                  />
                  {t.proVoicesTitle}
                </div>
                <div className="check-sub">{t.proVoicesSub}</div>
              </div>
            </div>

            {enableDiarization && (
              <div className="pill-bar">
                {speakerTargets.map((item) => (
                  <button
                    key={String(item.value)}
                    type="button"
                    disabled={isBusy}
                    className={`pill-opt ${speakerTarget === item.value ? 'active' : ''}`}
                    onClick={() => onSpeakerTargetChange(item.value)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-mega btn-coral"
          disabled={!canStart || isBusy}
          onClick={onStart}
        >
          <Play size={22} fill="currentColor" />
          {isBusy ? t.proCtaBusy : t.proCta}
        </button>
      </div>
    </section>
  );
}
