import { useState } from 'react';
import { Check, Copy, Cpu, Download, RefreshCw, Sparkles } from 'lucide-react';
import { UI_STRINGS, type UiLang, type UiMode } from '../i18n';
import type { SummaryMode } from '../types';
import { downloadTextFile, getBaseFileName } from '../utils/srt';

interface SummaryPanelProps {
  uiLang: UiLang;
  uiMode: UiMode;
  summary: string;
  summaryMode: SummaryMode;
  isGenerating: boolean;
  fileName: string;
  onChangeSummaryText: (text: string) => void;
  onGenerateSummary: (mode: SummaryMode) => void;
}

export function SummaryPanel({
  uiLang,
  uiMode,
  summary,
  summaryMode,
  isGenerating,
  fileName,
  onChangeSummaryText,
  onGenerateSummary,
}: SummaryPanelProps) {
  const t = UI_STRINGS[uiLang];
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!summary.trim()) return;
    try {
      await navigator.clipboard.writeText(summary);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = summary;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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

        {uiMode === 'pro' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm btn-yellow"
              disabled={isGenerating}
              onClick={() => onGenerateSummary('extractive')}
            >
              <RefreshCw size={13} /> {t.summaryBtnExtractive}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-cobalt"
              disabled={isGenerating}
              onClick={() => onGenerateSummary('llm')}
            >
              <Cpu size={13} /> {t.summaryBtnLlm}
            </button>
          </div>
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
                disabled={isGenerating}
                onClick={() => onGenerateSummary('extractive')}
              >
                <Sparkles size={16} /> {t.summaryGenInstant}
              </button>
              {uiMode === 'pro' && (
                <button
                  type="button"
                  className="btn btn-cobalt"
                  disabled={isGenerating}
                  onClick={() => onGenerateSummary('llm')}
                >
                  <Cpu size={16} /> {t.summaryGenLlm}
                </button>
              )}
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
                  onClick={handleCopy}
                >
                  {copied ? <Check size={17} /> : <Copy size={17} />}
                  {copied ? t.copiedSummary : t.copySummary}
                </button>
                <button
                  type="button"
                  className="btn btn-mint"
                  onClick={handleDownload}
                >
                  <Download size={17} /> {t.downloadSummary}
                </button>
              </div>

              {uiMode === 'pro' && (
                <span className="sticker">
                  {t.summaryModeLabel}:{' '}
                  {summaryMode === 'llm'
                    ? t.summaryModeLlm
                    : t.summaryModeExtractive}
                </span>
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
