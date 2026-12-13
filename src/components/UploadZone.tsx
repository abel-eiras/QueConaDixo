import { useRef, useState } from 'react';
import { FileAudio, Trash2, UploadCloud } from 'lucide-react';
import { ACCEPTED_MIME_STRING } from '../constants';
import { UI_STRINGS, type UiLang, type UiMode } from '../i18n';
import type { DecodedAudioMeta } from '../types';
import { formatClock } from '../utils/srt';
import { formatBytes } from '../utils/wavEncoder';

interface UploadZoneProps {
  uiLang: UiLang;
  uiMode: UiMode;
  audioMeta: DecodedAudioMeta | null;
  isDecoding: boolean;
  decodingMessage: string;
  disabled: boolean;
  onFileSelected: (file: File) => void;
  onClearFile: () => void;
}

const FORMAT_BADGES = [
  'MP3',
  'M4A',
  'OPUS (WHATSAPP)',
  'WAV',
  'OGG',
  'MP4',
  'MOV',
  'MKV',
  'WEBM',
  'FLAC',
];

export function UploadZone({
  uiLang,
  uiMode,
  audioMeta,
  isDecoding,
  decodingMessage,
  disabled,
  onFileSelected,
  onClearFile,
}: UploadZoneProps) {
  const t = UI_STRINGS[uiLang];
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || disabled) return;
    onFileSelected(files[0]);
  };

  return (
    <section className="brut-card">
      <div className="brut-card-header header-cobalt">
        <div className="brut-card-header-title">
          <span className="step-pill">01</span>
          <span>{t.step1Title}</span>
        </div>
        {audioMeta && (
          <button
            type="button"
            className="btn btn-sm btn-coral"
            onClick={onClearFile}
            disabled={disabled}
          >
            <Trash2 size={14} /> {t.changeFile}
          </button>
        )}
      </div>

      <div className="brut-card-body">
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_MIME_STRING}
          style={{ display: 'none' }}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {!audioMeta ? (
          <div
            role="button"
            tabIndex={0}
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onClick={() => !disabled && inputRef.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (!disabled) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
          >
            <div className="dropzone-icon-box">
              <UploadCloud size={34} strokeWidth={2.5} />
            </div>

            {isDecoding ? (
              <>
                <h2>{t.decodingTitle}</h2>
                <p>{decodingMessage || t.decodingDefault}</p>
              </>
            ) : (
              <>
                <h2>{t.dropTitle}</h2>
                <p>{t.dropSub}</p>
                <button
                  type="button"
                  className="btn btn-yellow"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!disabled) inputRef.current?.click();
                  }}
                >
                  <FileAudio size={18} /> {t.chooseFile}
                </button>
                {uiMode === 'pro' && (
                  <div className="format-tags">
                    {FORMAT_BADGES.map((fmt) => (
                      <span key={fmt} className="format-tag">
                        {fmt}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="file-deck">
            <div className="file-deck-top">
              <div>
                <div className="file-name">{audioMeta.fileName}</div>
                <div className="file-meta-pills">
                  <span className="sticker sticker-yellow">
                    {t.metaDuration}: {formatClock(audioMeta.duration)}
                  </span>
                  <span className="sticker">
                    {t.metaSize}: {formatBytes(audioMeta.fileSize)}
                  </span>
                  {uiMode === 'pro' && (
                    <span className="sticker sticker-mint">
                      {audioMeta.engine === 'ffmpeg'
                        ? t.engineFfmpeg
                        : audioMeta.engine === 'demo'
                          ? t.engineDemo
                          : t.engineWebAudio}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="waveform-box" aria-label="Forma de onda">
              {audioMeta.waveformPeaks.map((peak, i) => (
                <div
                  key={i}
                  className="wave-bar"
                  style={{ height: `${Math.round(peak * 100)}%` }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
