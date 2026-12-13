import { useState } from 'react';
import { Check, Copy, Download, RefreshCw, Sparkles } from 'lucide-react';
import { UI_STRINGS, type UiLang, type UiMode } from '../i18n';
import { downloadTextFile, getBaseFileName } from '../utils/srt';

interface SummaryPanelProps {
  uiLang: UiLang;
  uiMode: UiMode;
  summary: string;
  plainTranscript: string;
  fileName: string;
  onChangeSummaryText: (text: string) => void;
  onGenerateSummary: () => void;
}

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

export function SummaryPanel({
  uiLang,
  uiMode,
  summary,
  plainTranscript,
  fileName,
  onChangeSummaryText,
  onGenerateSummary,
}: SummaryPanelProps) {
  const t = UI_STRINGS[uiLang];
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedPlain, setCopiedPlain] = useState(false);

  const handleCopySummary = async () => {
    if (!summary.trim()) return;
    await copyText(summary);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  const handleCopyPlain = async () => {
    if (!plainTranscript.trim()) return;
    await copyText(plainTranscript);
    setCopiedPlain(true);
    setTimeout(() => setCopiedPlain(false), 2000);
  };

  const handleDownload = () => {
    if (!summary.trim()) return;
    const baseName = getBaseFileName(fileName);
    downloadTextFile(
      summary,
      `${baseName}_resumo.txt`,
      'text/plain;charset=utf-8'
    );
  };

  return (
    <section className="brut-card">
      <div className="brut-card-header header-lilac">
        <div className="brut-card-header-title">
          <span className="step-pill">05</span>
          <span>
            <Sparkles size={18} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            {t.summaryTitle}
          </span>
        </div>

        {summary && uiMode === 'pro' && (
          <button
            type="button"
            className="btn btn-sm btn-yellow"
            onClick={onGenerateSummary}
          >
            <RefreshCw size={13} /> {t.summaryRefreshBtn}
          </button>
        )}
      </div>

      <div className="brut-card-body">
        {!summary ? (
          <div style={{ textAlign: 'center', padding: '18px 10px' }}>
            <p style={{ margin: '0 0 14px', fontWeight: 700 }}>
              {t.summaryEmptyPrompt}
            </p>
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                className="btn btn-yellow"
                onClick={onGenerateSummary}
              >
                <Sparkles size={16} /> {t.summaryGenInstant}
              </button>
              <button
                type="button"
                className="btn btn-cobalt"
                onClick={handleCopyPlain}
              >
                {copiedPlain ? <Check size={16} /> : <Copy size={16} />}
                {copiedPlain ? t.copiedPlainForAi : t.copyPlainForAi}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                marginBottom: 14,
              }}
            >
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-yellow"
                  onClick={handleCopySummary}
                >
                  {copiedSummary ? <Check size={17} /> : <Copy size={17} />}
                  {copiedSummary ? t.copiedSummary : t.copySummary}
                </button>
                <button
                  type="button"
                  className="btn btn-mint"
                  onClick={handleDownload}
                >
                  <Download size={17} /> {t.downloadSummary}
                </button>
                <button
                  type="button"
                  className="btn btn-cobalt"
                  onClick={handleCopyPlain}
                >
                  {copiedPlain ? <Check size={17} /> : <Copy size={17} />}
                  {copiedPlain ? t.copiedPlainForAi : t.copyPlainForAi}
                </button>
              </div>

              {uiMode === 'pro' && (
                <span className="sticker">{t.summaryBadgeZeroMb}</span>
              )}
            </div>

            <textarea
              className="summary-textarea"
              value={summary}
              onChange={(e) => onChangeSummaryText(e.target.value)}
              aria-label={t.summaryTitle}
            />
          </>
        )}
      </div>
    </section>
  );
}
