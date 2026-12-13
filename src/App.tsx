import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { ConfigPanel } from './components/ConfigPanel';
import { Header } from './components/Header';
import { ProgressDeck } from './components/ProgressDeck';
import { SpeakerPanel } from './components/SpeakerPanel';
import { TranscriptView } from './components/TranscriptView';
import { UploadZone } from './components/UploadZone';
import { APP_NAME, NOS_GALICIAN_MODEL_ID } from './constants';
import { UI_STRINGS, type UiLang, type UiMode } from './i18n';
import type {
  AppStage,
  ComputeBackend,
  DecodedAudioMeta,
  ModelId,
  SpeakerProfile,
  TranscriptSegment,
  WorkerOutboundMessage,
} from './types';
import { decodeAudioFile } from './utils/audioDecoder';
import { createInteractiveDemo } from './utils/demoData';
import { detectIsMobile } from './utils/device';
import {
  buildSpeakerProfiles,
  clusterSpeakers,
  type SpeakerCountTarget,
} from './utils/diarization';
import { encodeAudioSliceToWav } from './utils/wavEncoder';

function readStoredLang(): UiLang {
  try {
    const val = localStorage.getItem('transcriptor_ui_lang');
    if (val === 'es' || val === 'gl') return val;
  } catch {
    // ignore storage errors
  }
  return 'gl';
}

function readStoredMode(): UiMode {
  try {
    const val = localStorage.getItem('transcriptor_ui_mode');
    if (val === 'lerdo' || val === 'pro') return val;
  } catch {
    // ignore storage errors
  }
  return 'lerdo';
}

export function App() {
  const [uiLang, setUiLang] = useState<UiLang>(readStoredLang);
  const [uiMode, setUiMode] = useState<UiMode>(readStoredMode);

  const t = UI_STRINGS[uiLang];

  const [hasWebGPU, setHasWebGPU] = useState<boolean | null>(null);
  const [isMobile, setIsMobile] = useState<boolean>(() => detectIsMobile());
  const [stage, setStage] = useState<AppStage>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Audio state
  const pcmRef = useRef<Float32Array | null>(null);
  const [audioMeta, setAudioMeta] = useState<DecodedAudioMeta | null>(null);
  const [decodingMessage, setDecodingMessage] = useState('');

  // Config state
  const [language, setLanguage] = useState<string>(() =>
    readStoredLang() === 'es' ? 'spanish' : 'galician'
  );
  const [languageTouched, setLanguageTouched] = useState<boolean>(false);
  const [modelId, setModelId] = useState<ModelId>(() => {
    if (detectIsMobile()) return 'onnx-community/whisper-tiny';
    return readStoredLang() === 'es'
      ? 'onnx-community/whisper-small'
      : NOS_GALICIAN_MODEL_ID;
  });
  const [preferredBackend, setPreferredBackend] =
    useState<ComputeBackend>('auto');
  const [enableDiarization, setEnableDiarization] = useState<boolean>(true);
  const [speakerTarget, setSpeakerTarget] = useState<SpeakerCountTarget>('auto');

  // Progress state
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [progressDetail, setProgressDetail] = useState('');
  const [etaSeconds, setEtaSeconds] = useState<number | null>(null);
  const [stalledWarning, setStalledWarning] = useState(false);
  const [liveSegments, setLiveSegments] = useState<TranscriptSegment[]>([]);

  // Watchdog refs to auto-rescue hung WebGPU drivers (e.g., Linux integrated Chromium webviews)
  const lastProgressAtRef = useRef<number>(Date.now());
  const activeBackendRef = useRef<'webgpu' | 'wasm' | null>(null);
  const currentJobRef = useRef<{
    modelId: ModelId;
    language: string;
    enableDiarization: boolean;
  } | null>(null);

  // Results state
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [speakers, setSpeakers] = useState<SpeakerProfile[]>([]);

  // Inline audio sample playback state
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const activeUrlRef = useRef<string | null>(null);
  const [activeClipKey, setActiveClipKey] = useState<string | null>(null);

  // Worker ref + live refs so worker callbacks see fresh state
  const workerRef = useRef<Worker | null>(null);
  const speakerTargetRef = useRef<SpeakerCountTarget>(speakerTarget);
  const uiLangRef = useRef<UiLang>(uiLang);
  const uiModeRef = useRef<UiMode>(uiMode);

  useEffect(() => {
    speakerTargetRef.current = speakerTarget;
  }, [speakerTarget]);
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

  const spawnWorker = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }

    const worker = new Worker(new URL('./workers/aiWorker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerOutboundMessage>) => {
      const msg = event.data;

      if (msg.type === 'capabilities') {
        setHasWebGPU(msg.hasWebGPU);
        const mobileNow = detectIsMobile() || msg.isMobile;
        setIsMobile(mobileNow);
        if (!mobileNow && !msg.hasWebGPU) {
          // On CPU-only desktops (e.g. embedded browsers without GPU), default PRO model to balanced whisper-base
          setModelId((prev) =>
            prev === 'onnx-community/whisper-small'
              ? 'onnx-community/whisper-base'
              : prev
          );
        }
        return;
      }

      if (msg.type === 'progress') {
        lastProgressAtRef.current = Date.now();
        setStalledWarning(false);
        if (msg.backend) activeBackendRef.current = msg.backend;
        setStage(msg.stage);
        setProgressPercent(msg.percent);
        setProgressMessage(msg.message);
        setProgressDetail(msg.detail ?? '');
        setEtaSeconds(msg.etaSeconds ?? null);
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
        setStage('done');
        setProgressPercent(100);
        return;
      }

      if (msg.type === 'cancelled') {
        setStage('idle');
        setProgressMessage(UI_STRINGS[uiLangRef.current].cancelledMsg);
        setProgressDetail('');
        return;
      }

      if (msg.type === 'error') {
        setErrorMsg(msg.message);
        setStage('error');
      }
    };

    worker.onerror = (err) => {
      setErrorMsg(err.message || UI_STRINGS[uiLangRef.current].errorWorkerFallback);
      setStage('error');
    };

    worker.postMessage({
      type: 'check-capabilities',
      baseUrl: new URL('./', window.location.href).href,
    });
  }, []);

  useEffect(() => {
    spawnWorker();
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
      stopPlayback();
    };
  }, [spawnWorker, stopPlayback]);

  const handleFileSelected = async (file: File) => {
    stopPlayback();
    setErrorMsg(null);
    setSegments([]);
    setSpeakers([]);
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
      setErrorMsg(err instanceof Error ? err.message : t.errorDecodeFallback);
      setStage('error');
    }
  };

  const handleClearFile = () => {
    stopPlayback();
    pcmRef.current = null;
    setAudioMeta(null);
    setSegments([]);
    setSpeakers([]);
    setLiveSegments([]);
    setErrorMsg(null);
    setStage('idle');
  };

  const startJobOnWorker = useCallback(
    (
      chosenModel: ModelId,
      chosenLanguage: string,
      diarization: boolean,
      chosenBackend: ComputeBackend,
      bannerMsg?: string
    ) => {
      if (!pcmRef.current || !workerRef.current) return;
      stopPlayback();
      setErrorMsg(null);
      setSegments([]);
      setSpeakers([]);
      setLiveSegments([]);
      setEtaSeconds(null);
      setStalledWarning(false);
      lastProgressAtRef.current = Date.now();
      activeBackendRef.current = chosenBackend === 'wasm' ? 'wasm' : null;
      currentJobRef.current = {
        modelId: chosenModel,
        language: chosenLanguage,
        enableDiarization: diarization,
      };
      setStage('loading-model');
      setProgressPercent(2);
      setProgressMessage(bannerMsg ?? UI_STRINGS[uiLangRef.current].initWhisperMsg);
      setProgressDetail(UI_STRINGS[uiLangRef.current].initWhisperDetail);

      workerRef.current.postMessage({
        type: 'transcribe',
        audio: pcmRef.current,
        modelId: chosenModel,
        language: chosenLanguage,
        enableDiarization: diarization,
        preferredBackend: chosenBackend,
        baseUrl: new URL('./', window.location.href).href,
      });
    },
    [stopPlayback]
  );

  const handleStartTranscription = () => {
    // In LERDO mode:
    // - Desktop + Galego         -> PROXECTO NÓS (native Galician Whisper Large-v3-Turbo!)
    // - Desktop + Other (WebGPU) -> PRECISO (whisper-small)
    // - Desktop + Other (CPU)    -> EQUILIBRADO (whisper-base)
    // - Mobile                   -> RÁPIDO (whisper-tiny) + CPU/WASM
    const chosenModel: ModelId =
      uiMode === 'lerdo'
        ? isMobile
          ? 'onnx-community/whisper-tiny'
          : language === 'galician'
            ? NOS_GALICIAN_MODEL_ID
            : hasWebGPU
              ? 'onnx-community/whisper-small'
              : 'onnx-community/whisper-base'
        : modelId;
    const chosenBackend: ComputeBackend =
      uiMode === 'lerdo' ? (isMobile ? 'wasm' : 'auto') : preferredBackend;

    startJobOnWorker(chosenModel, language, enableDiarization, chosenBackend);
  };

  const handleFallbackWebgpuToCpu = useCallback(() => {
    const job = currentJobRef.current;
    if (!pcmRef.current || !job) return;
    // Terminate hung WebGPU worker and retry on CPU/WASM KEEPING the user's chosen model!
    spawnWorker();
    setTimeout(() => {
      startJobOnWorker(
        job.modelId,
        job.language,
        job.enableDiarization,
        'wasm',
        UI_STRINGS[uiLangRef.current].webgpuTimeoutFallback
      );
    }, 60);
  }, [spawnWorker, startJobOnWorker]);

  const handleFallbackFastCpu = useCallback(() => {
    const job = currentJobRef.current;
    if (!pcmRef.current || !job) return;
    // Manual rescue button: switch to lightweight model in CPU/WASM
    spawnWorker();
    const fastModel: ModelId = isMobile
      ? 'onnx-community/whisper-tiny'
      : 'onnx-community/whisper-base';
    setTimeout(() => {
      startJobOnWorker(
        fastModel,
        job.language,
        job.enableDiarization,
        'wasm',
        UI_STRINGS[uiLangRef.current].webgpuTimeoutFallback
      );
    }, 60);
  }, [isMobile, spawnWorker, startJobOnWorker]);

  // Stall watchdog: automatically rescues hung WebGPU drivers keeping the same model,
  // and surfaces a manual fast-mode rescue button if any CPU block stalls > 55s.
  useEffect(() => {
    if (
      stage !== 'loading-model' &&
      stage !== 'transcribing' &&
      stage !== 'diarizing'
    ) {
      setStalledWarning(false);
      return;
    }

    const id = window.setInterval(() => {
      const silentSec = (Date.now() - lastProgressAtRef.current) / 1000;
      const isTurbo =
        currentJobRef.current?.modelId === 'onnx-community/whisper-large-v3-turbo' ||
        currentJobRef.current?.modelId === NOS_GALICIAN_MODEL_ID;
      const webgpuLimit =
        stage === 'loading-model' ? (isTurbo ? 45 : 25) : 45;
      if (activeBackendRef.current === 'webgpu' && silentSec >= webgpuLimit) {
        activeBackendRef.current = 'wasm';
        handleFallbackWebgpuToCpu();
        return;
      }
      if (silentSec >= 55) {
        setStalledWarning(true);
      }
    }, 3000);

    return () => window.clearInterval(id);
  }, [stage, handleFallbackWebgpuToCpu]);

  const handleCancel = () => {
    spawnWorker();
    setStage('idle');
    setProgressMessage(t.cancelledMsg);
    setProgressDetail('');
    setEtaSeconds(null);
    setStalledWarning(false);
    setLiveSegments([]);
  };

  const handleLoadDemo = () => {
    stopPlayback();
    setErrorMsg(null);
    const demo = createInteractiveDemo(uiLang);
    pcmRef.current = demo.pcm;
    setAudioMeta(demo.meta);
    setEnableDiarization(true);
    setSpeakerTarget('auto');

    const clustered = clusterSpeakers(demo.segments, 'auto');
    setSegments(clustered.segments);
    setSpeakers(clustered.speakers);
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
    setSpeakers((prev) =>
      prev.map((sp) => (sp.id === speakerId ? { ...sp, customName } : sp))
    );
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

  const isBusy =
    stage === 'decoding' ||
    stage === 'loading-model' ||
    stage === 'transcribing' ||
    stage === 'diarizing';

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
        onChangeLang={(nextLang) => {
          setUiLang(nextLang);
          if (!languageTouched) {
            const nextAudioLang = nextLang === 'es' ? 'spanish' : 'galician';
            setLanguage(nextAudioLang);
            if (!isMobile) {
              setModelId(
                nextAudioLang === 'galician'
                  ? NOS_GALICIAN_MODEL_ID
                  : 'onnx-community/whisper-small'
              );
            }
          }
        }}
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
        preferredBackend={preferredBackend}
        enableDiarization={enableDiarization}
        speakerTarget={speakerTarget}
        canStart={Boolean(audioMeta && pcmRef.current)}
        isBusy={isBusy}
        hasWebGPU={hasWebGPU}
        isMobile={isMobile}
        onLanguageChange={(next) => {
          setLanguage(next);
          setLanguageTouched(true);
          if (next === 'galician' && !isMobile) {
            setModelId(NOS_GALICIAN_MODEL_ID);
          } else if (next !== 'galician' && modelId === NOS_GALICIAN_MODEL_ID) {
            setModelId('onnx-community/whisper-small');
          }
        }}
        onModelChange={setModelId}
        onBackendChange={setPreferredBackend}
        onToggleDiarization={setEnableDiarization}
        onSpeakerTargetChange={setSpeakerTarget}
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
          etaSeconds={etaSeconds}
          stalledWarning={stalledWarning}
          liveSegments={liveSegments}
          onCancel={handleCancel}
          onFallbackFastCpu={handleFallbackFastCpu}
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
