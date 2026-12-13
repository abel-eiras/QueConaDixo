import { Cpu, Lock, Sliders, Sparkles, Zap } from 'lucide-react';
import { APP_NAME } from '../constants';
import { UI_STRINGS, type UiLang, type UiMode } from '../i18n';

interface HeaderProps {
  uiLang: UiLang;
  uiMode: UiMode;
  isBusy: boolean;
  hasWebGPU: boolean | null;
  onChangeLang: (lang: UiLang) => void;
  onChangeMode: (mode: UiMode) => void;
  onLoadDemo: () => void;
}

export function Header({
  uiLang,
  uiMode,
  isBusy,
  hasWebGPU,
  onChangeLang,
  onChangeMode,
  onLoadDemo,
}: HeaderProps) {
  const t = UI_STRINGS[uiLang];

  return (
    <>
      <div className="privacy-strip">
        <div className="privacy-strip-left">
          <span className="privacy-dot" aria-hidden="true" />
          <span>{t.privacyStripLeft}</span>
        </div>
      </div>

      {/* Prominent Brutalist Language (GL first!) + Complexity Mode (LERDO / PRO) Bar */}
      <div className="control-bar">
        <div className="switcher-group" role="group" aria-label={t.langLabel}>
          <span className="switcher-label">{t.langLabel}:</span>
          <div className="seg-switch">
            <button
              type="button"
              className={`seg-btn ${uiLang === 'gl' ? 'active active-lang' : ''}`}
              onClick={() => onChangeLang('gl')}
              aria-pressed={uiLang === 'gl'}
            >
              🌊 GALEGO
            </button>
            <button
              type="button"
              className={`seg-btn ${uiLang === 'es' ? 'active active-lang' : ''}`}
              onClick={() => onChangeLang('es')}
              aria-pressed={uiLang === 'es'}
            >
              🇪🇸 ESPAÑOL
            </button>
          </div>
        </div>

        <div className="switcher-group" role="group" aria-label={t.modeLabel}>
          <span className="switcher-label">{t.modeLabel}:</span>
          <div className="seg-switch">
            <button
              type="button"
              className={`seg-btn ${uiMode === 'lerdo' ? 'active active-lerdo' : ''}`}
              onClick={() => onChangeMode('lerdo')}
              aria-pressed={uiMode === 'lerdo'}
              title={t.modeLerdoHint}
            >
              🐣 {t.modeLerdo}
            </button>
            <button
              type="button"
              className={`seg-btn ${uiMode === 'pro' ? 'active active-pro' : ''}`}
              onClick={() => onChangeMode('pro')}
              aria-pressed={uiMode === 'pro'}
              title={t.modeProHint}
            >
              <Sliders size={14} /> {t.modePro}
            </button>
          </div>
        </div>
      </div>

      <header className="hero-header">
        <div className="hero-brand">
          <div
            className={`cassette-emblem ${isBusy ? 'spinning' : ''}`}
            aria-hidden="true"
          >
            <div className="cassette-reels">
              <div className="reel" />
              <div className="reel" />
            </div>
            <div className="cassette-window" />
          </div>

          <div className="hero-title-group">
            <h1>{APP_NAME}</h1>
            <p className="hero-subtitle">{t.subtitle}</p>
          </div>
        </div>

        <div className="hero-actions">
          <div className="badge-row">
            <span className="sticker sticker-mint tilt-left">
              <Lock size={14} /> {t.badgePrivate}
            </span>
            {uiMode === 'pro' && hasWebGPU === true && (
              <span className="sticker sticker-cobalt tilt-right">
                <Zap size={14} /> {t.badgeWebGpu}
              </span>
            )}
            {uiMode === 'pro' && hasWebGPU === false && (
              <span className="sticker sticker-coral tilt-right">
                <Cpu size={14} /> {t.badgeCpu}
              </span>
            )}
          </div>

          <button
            type="button"
            className="btn btn-sm btn-pink"
            onClick={onLoadDemo}
            disabled={isBusy}
            title={t.demoButtonTitle}
          >
            <Sparkles size={15} /> {t.demoButton}
          </button>
        </div>
      </header>
    </>
  );
}
