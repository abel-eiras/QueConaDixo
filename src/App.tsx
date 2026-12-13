import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { ConfigPanel } from './components/ConfigPanel';
import { Header } from './components/Header';
import { ProgressDeck } from './components/ProgressDeck';
import { SpeakerPanel } from './components/SpeakerPanel';
import { SummaryPanel } from './components/SummaryPanel';
import { TranscriptView } from './components/TranscriptView';
import { UploadZone } from './components/UploadZone';
import { APP_NAME } from './constants';
import { UI_STRINGS, type UiLang, type UiMode } from './i18n';
import type {
  AppStage,
  DecodedAudioMeta,
  ModelId,
  SpeakerProfile,
  SummaryMode,
  TranscriptSegment,
  WorkerOutboundMessage,
} from './types';
import { decodeAudioFile } from './utils/audioDecoder';
import { createInteractiveDemo } from './utils/demoData';
import {
  buildSpeakerProfiles,
  clusterSpeakers,
  type SpeakerCountTarget,
} from './utils/diarization';
import { generateExtractiveSummary } from './utils/extractiveSummary';
import { buildPlainTranscript } from './utils/srt';
import { encodeAudioSliceToWav } from './utils/wavEncoder';

function readStoredLang(): UiLang {
  try {
    const val = localStorage.getItem('transcriptor_ui_lang');
    if (val === 'es' || val === 'gl') return val;
  } catch {
    // ignore storage errors
  }
  return 'gl'; // Galego first by default!
}

function readStoredMode(): UiMode {
  try {
    const val = localStorage.getItem('transcriptor_ui_mode');
    if (val === 'lerdo' || val === 'pro') return val;
  } catch {
    // ignore storage errors
  }
  return 'lerdo'; // Light "lerdo" mode by default for zero-friction friends & family UX
}

export function App() {
  const [uiLang, setUiLang] = useState<UiLang>(readStoredLang);
  const [uiMode, setUiMode] = useState<UiMode>(readStoredMode);

  const t = UI_STRINGS[uiLang];

  const [hasWebGPU, setHasWebGPU] = useState<boolean | null>(null);
  const [stage, setStage] = useState<AppStage>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Audio state
  const pcmRef = useRef<Float32Array | null>(null);
  const [audioMeta, setAudioMeta] = useState<DecodedAudioMeta | null>(null);
  const [decodingMessage, setDecodingMessage] = useState('');

  // Config state
  const [language, setLanguage] = useState<string>('auto');
  const [modelId, setModelId] = useState<ModelId>('onnx-community/whisper-base');
  const [enableDiarization, setEnableDiarization] = useState<boolean>(true);
  const [speakerTarget, setSpeakerTarget] = useState<SpeakerCountTarget>('auto');
  const [enableSummary, setEnableSummary] = useState<boolean>(false);
  const [summaryMode, setSummaryMode] = useState<SummaryMode>('extractive');

  // Progress state
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [progressDetail, setProgressDetail] = useState('');
  const [liveSegments, setLiveSegments] = useState<TranscriptSegment[]>([]);

  // Results state
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [speakers, setSpeakers] = useState<SpeakerProfile[]>([]);
  const [summaryText, setSummaryText] = useState<string>('');
  const [activeSummaryMode, setActiveSummaryMode] =
    useState<SummaryMode>('extractive');
  const [summaryEditedManually, setSummaryEditedManually] = useState(false);

  // Inline audio sample playback state
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const activeUrlRef = useRef<string | null>(null);
  const [activeClipKey, setActiveClipKey] = useState<string | null>(null);

  // Worker ref + live refs so worker callbacks see fresh state
  const workerRef = useRef<Worker | null>(null);
  const speakerTargetRef = useRef<SpeakerCountTarget>(speakerTarget);
  const enableSummaryRef = useRef<boolean>(enableSummary);
  const summaryModeRef = useRef<SummaryMode>(summaryMode);
  const languageRef = useRef<string>(language);
  const uiLangRef = useRef<UiLang>(uiLang);
  const uiModeRef = useRef<UiMode>(uiMode);

  useEffect(() => {
    speakerTargetRef.current = speakerTarget;
  }, [speakerTarget]);
  useEffect(() => {
    enableSummaryRef.current = enableSummary;
  }, [enableSummary]);
  useEffect(() => {
    summaryModeRef.current = summaryMode;
  }, [summaryMode]);
  useEffect(() => {
    languageRef.current = language;
  }, [language]);
  useEffect(() => {
    uiLangRef.current = uiLang;
    document.documentElement.lang = uiLang;
    try {
      localStorage.setItem('transcriptor_ui_lang', uiLang);
    } catch {
      // ignore
    }
  }, [uiLang]);
  useEffect(() => {
    uiModeRef.current = uiMode;
    try {
      localStorage.setItem('transcriptor_ui_mode', uiMode);
    } catch {
      // ignore
    }
  }, [uiMode]);

  const stopPlayback = useCallback(() => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.src = '';
      audioElRef.current = null;
    }
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
    setActiveClipKey(null);
  }, []);

  const triggerLlmSummary = useCallback(
    (segs: TranscriptSegment[], spks: SpeakerProfile[]) => {
      if (!workerRef.current || segs.length === 0) return;
      const plain = buildPlainTranscript(segs, spks);
      if (!plain.trim()) return;
      const strings = UI_STRINGS[uiLangRef.current];
      setStage('summarizing');
      setProgressPercent(5);
      setProgressMessage(strings.initSummaryMsg);
      setProgressDetail('');
      workerRef.current.postMessage({
        type: 'summarize',
        transcriptText: plain,
        languageHint:
          languageRef.current !== 'auto'
            ? languageRef.current
            : uiLangRef.current === 'gl'
              ? 'galician'
              : 'spanish',
      });
    },
    []
  );

  // Initialize dedicated AI Web Worker
  useEffect(() => {
    const worker = new Worker(new URL('./workers/aiWorker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerOutboundMessage>) => {
      const msg = event.data;

      if (msg.type === 'capabilities') {
        setHasWebGPU(msg.hasWebGPU);
        return;
      }

      if (msg.type === 'progress') {
        setStage(msg.stage);
        setProgressPercent(msg.percent);
        setProgressMessage(msg.message);
        setProgressDetail(msg.detail ?? '');
        if (msg.partialSegments && msg.partialSegments.length > 0) {
          setLiveSegments(msg.partialSegments);
        }
        return;
      }

      if (msg.type === 'transcribe-complete') {
        const effectiveTarget =
          uiModeRef.current === 'lerdo' ? 'auto' : speakerTargetRef.current;
        const clustered = clusterSpeakers(msg.segments, effectiveTarget);
        setSegments(clustered.segments);
        setSpeakers(clustered.speakers);
        setLiveSegments([]);

        if (enableSummaryRef.current) {
          const useLlm =
            uiModeRef.current === 'pro' && summaryModeRef.current === 'llm';
          if (useLlm) {
            triggerLlmSummary(clustered.segments, clustered.speakers);
            return;
          }
          const extSummary = generateExtractiveSummary(
            clustered.segments,
            clustered.speakers,
            uiLangRef.current
          );
          setSummaryText(extSummary);
          setActiveSummaryMode('extractive');
          setSummaryEditedManually(false);
        }

        setStage('done');
        setProgressPercent(100);
        return;
      }

      if (msg.type === 'summary-complete') {
        setSummaryText(msg.summary);
        setActiveSummaryMode(msg.mode);
        setSummaryEditedManually(false);
        setStage('done');
        setProgressPercent(100);
        return;
      }

      if (msg.type === 'cancelled') {
        setStage((prev) => (prev === 'summarizing' ? 'done' : 'idle'));
        setProgressMessage(UI_STRINGS[uiLangRef.current].cancelledMsg);
        setProgressDetail('');
        return;
      }

      if (msg.type === 'error') {
        setErrorMsg(msg.message);
        setStage((prev) => (prev === 'summarizing' ? 'done' : 'error'));
      }
    };

    worker.onerror = (err) => {
      setErrorMsg(err.message || UI_STRINGS[uiLangRef.current].errorWorkerFallback);
      setStage('error');
    };

    worker.postMessage({ type: 'check-capabilities' });

    return () => {
      worker.terminate();
      workerRef.current = null;
      stopPlayback();
    };
  }, [stopPlayback, triggerLlmSummary]);

  const handleChangeLang = (nextLang: UiLang) => {
    setUiLang(nextLang);
    // Keep extractive summary headings synchronized when switching UI language
    if (
      segments.length > 0 &&
      summaryText &&
      activeSummaryMode === 'extractive' &&
      !summaryEditedManually
    ) {
      setSummaryText(generateExtractiveSummary(segments, speakers, nextLang));
    }
  };

  const handleFileSelected = async (file: File) => {
    stopPlayback();
    setErrorMsg(null);
    setSegments([]);
    setSpeakers([]);
    setSummaryText('');
    setLiveSegments([]);
    setStage('decoding');
    setDecodingMessage(t.decodingDefault);

    try {
      const decoded = await decodeAudioFile(file, (status) => {
        setDecodingMessage(status);
      });
      pcmRef.current = decoded.pcm;
      setAudioMeta(decoded.meta);
      setStage('idle');
    } catch (err) {
      pcmRef.current = null;
      setAudioMeta(null);
      setErrorMsg(
        err instanceof Error ? err.message : t.errorDecodeFallback
      );
      setStage('error');
    }
  };

  const handleClearFile = () => {
    stopPlayback();
    pcmRef.current = null;
    setAudioMeta(null);
    setSegments([]);
    setSpeakers([]);
    setSummaryText('');
    setLiveSegments([]);
    setErrorMsg(null);
    setStage('idle');
  };

  const handleStartTranscription = () => {
    if (!pcmRef.current || !workerRef.current) return;
    stopPlayback();
    setErrorMsg(null);
    setSegments([]);
    setSpeakers([]);
    setSummaryText('');
    setLiveSegments([]);
    setStage('loading-model');
    setProgressPercent(2);
    setProgressMessage(t.initWhisperMsg);
    setProgressDetail(t.initWhisperDetail);

    // In LERDO mode always use zero-headache sensible defaults (whisper-base + auto language)
    const chosenModel: ModelId =
      uiMode === 'lerdo' ? 'onnx-community/whisper-base' : modelId;
    const chosenLanguage = uiMode === 'lerdo' ? 'auto' : language;

    workerRef.current.postMessage({
      type: 'transcribe',
      audio: pcmRef.current,
      modelId: chosenModel,
      language: chosenLanguage,
      enableDiarization,
    });
  };

  const handleCancel = () => {
    workerRef.current?.postMessage({ type: 'cancel' });
  };

  const handleLoadDemo = () => {
    stopPlayback();
    setErrorMsg(null);
    const demo = createInteractiveDemo(uiLang);
    pcmRef.current = demo.pcm;
    setAudioMeta(demo.meta);
    setEnableDiarization(true);
    setEnableSummary(true);
    setSpeakerTarget('auto');

    const clustered = clusterSpeakers(demo.segments, 'auto');
    setSegments(clustered.segments);
    setSpeakers(clustered.speakers);

    const ext = generateExtractiveSummary(
      clustered.segments,
      clustered.speakers,
      uiLang
    );
    setSummaryText(ext);
    setActiveSummaryMode('extractive');
    setSummaryEditedManually(false);
    setStage('done');
  };

  const handlePlayClip = (clipKey: string, start: number, end: number) => {
    if (activeClipKey === clipKey) {
      stopPlayback();
      return;
    }
    stopPlayback();

    const pcm = pcmRef.current;
    if (!pcm) return;

    const wavBlob = encodeAudioSliceToWav(pcm, start, end);
    const url = URL.createObjectURL(wavBlob);
    activeUrlRef.current = url;

    const audio = new Audio(url);
    audioElRef.current = audio;
    setActiveClipKey(clipKey);

    audio.onended = () => stopPlayback();
    audio.onerror = () => stopPlayback();
    audio.play().catch(() => stopPlayback());
  };

  const handleRenameSpeaker = (speakerId: string, customName: string) => {
    setSpeakers((prev) => {
      const updated = prev.map((sp) =>
        sp.id === speakerId ? { ...sp, customName } : sp
      );
      if (
        summaryText &&
        activeSummaryMode === 'extractive' &&
        !summaryEditedManually
      ) {
        setSummaryText(generateExtractiveSummary(segments, updated, uiLang));
      }
      return updated;
    });
  };

  const handleRecluster = (target: SpeakerCountTarget) => {
    setSpeakerTarget(target);
    if (segments.length === 0) return;

    const existingNames: Record<string, string> = {};
    speakers.forEach((s) => {
      if (s.customName.trim()) existingNames[s.id] = s.customName;
    });

    const clustered = clusterSpeakers(segments, target, existingNames);
    setSegments(clustered.segments);
    setSpeakers(clustered.speakers);

    if (
      summaryText &&
      activeSummaryMode === 'extractive' &&
      !summaryEditedManually
    ) {
      setSummaryText(
        generateExtractiveSummary(clustered.segments, clustered.speakers, uiLang)
      );
    }
  };

  const handleUpdateSegmentText = (segmentId: string, text: string) => {
    setSegments((prev) =>
      prev.map((seg) => (seg.id === segmentId ? { ...seg, text } : seg))
    );
  };

  const handleUpdateSegmentSpeaker = (segmentId: string, speakerId: string) => {
    const existingNames: Record<string, string> = {};
    speakers.forEach((s) => {
      if (s.customName.trim()) existingNames[s.id] = s.customName;
    });

    setSegments((prev) => {
      const updated = prev.map((seg) =>
        seg.id === segmentId ? { ...seg, speakerId } : seg
      );
      setSpeakers(buildSpeakerProfiles(updated, new Map(), existingNames));
      return updated;
    });
  };

  const handleGenerateSummary = (mode: SummaryMode) => {
    if (segments.length === 0) return;
    setEnableSummary(true);
    setSummaryMode(mode);

    if (mode === 'extractive') {
      const ext = generateExtractiveSummary(segments, speakers, uiLang);
      setSummaryText(ext);
      setActiveSummaryMode('extractive');
      setSummaryEditedManually(false);
    } else {
      triggerLlmSummary(segments, speakers);
    }
  };

  const isBusy =
    stage === 'decoding' ||
    stage === 'loading-model' ||
    stage === 'transcribing' ||
    stage === 'diarizing' ||
    stage === 'summarizing';

  const hasEmbeddings = segments.some(
    (s) => Array.isArray(s.embedding) && s.embedding.length > 0
  );

  return (
    <div className="app-shell">
      <Header
        uiLang={uiLang}
        uiMode={uiMode}
        isBusy={isBusy}
        hasWebGPU={hasWebGPU}
        onChangeLang={handleChangeLang}
        onChangeMode={setUiMode}
        onLoadDemo={handleLoadDemo}
      />

      {errorMsg && (
        <div className="error-banner" role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={20} />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setErrorMsg(null)}
            aria-label="Cerrar"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <UploadZone
        uiLang={uiLang}
        uiMode={uiMode}
        audioMeta={audioMeta}
        isDecoding={stage === 'decoding'}
        decodingMessage={decodingMessage}
        disabled={isBusy}
        onFileSelected={handleFileSelected}
        onClearFile={handleClearFile}
      />

      <ConfigPanel
        uiLang={uiLang}
        uiMode={uiMode}
        language={language}
        modelId={modelId}
        enableDiarization={enableDiarization}
        speakerTarget={speakerTarget}
        enableSummary={enableSummary}
        summaryMode={summaryMode}
        canStart={Boolean(audioMeta && pcmRef.current)}
        isBusy={isBusy}
        hasWebGPU={hasWebGPU}
        onLanguageChange={setLanguage}
        onModelChange={setModelId}
        onToggleDiarization={setEnableDiarization}
        onSpeakerTargetChange={setSpeakerTarget}
        onToggleSummary={setEnableSummary}
        onSummaryModeChange={setSummaryMode}
        onSwitchToPro={() => setUiMode('pro')}
        onStart={handleStartTranscription}
      />

      {isBusy && stage !== 'decoding' && (
        <ProgressDeck
          uiLang={uiLang}
          stage={stage}
          percent={progressPercent}
          message={progressMessage}
          detail={progressDetail}
          liveSegments={liveSegments}
          onCancel={handleCancel}
        />
      )}

      {segments.length > 0 && (
        <>
          <SpeakerPanel
            uiLang={uiLang}
            uiMode={uiMode}
            speakers={speakers}
            hasEmbeddings={hasEmbeddings}
            speakerTarget={speakerTarget}
            activeClipKey={activeClipKey}
            onRenameSpeaker={handleRenameSpeaker}
            onPlayClip={handlePlayClip}
            onRecluster={handleRecluster}
          />

          <TranscriptView
            uiLang={uiLang}
            uiMode={uiMode}
            segments={segments}
            speakers={speakers}
            fileName={audioMeta?.fileName ?? 'transcripcion'}
            activeClipKey={activeClipKey}
            onPlaySegment={handlePlayClip}
            onUpdateSegmentText={handleUpdateSegmentText}
            onUpdateSegmentSpeaker={handleUpdateSegmentSpeaker}
          />

          <SummaryPanel
            uiLang={uiLang}
            uiMode={uiMode}
            summary={summaryText}
            summaryMode={activeSummaryMode}
            isGenerating={stage === 'summarizing'}
            fileName={audioMeta?.fileName ?? 'transcripcion'}
            onChangeSummaryText={(txt) => {
              setSummaryText(txt);
              setSummaryEditedManually(true);
            }}
            onGenerateSummary={handleGenerateSummary}
          />
        </>
      )}

      <footer className="app-footer">
        <span>
          <strong>{APP_NAME}</strong> · {t.footerLeft}
        </span>
        <span>{t.footerRight}</span>
      </footer>
    </div>
  );
}
export default App;
