export type ModelId =
  | 'onnx-community/whisper-tiny'
  | 'onnx-community/whisper-base'
  | 'onnx-community/whisper-small'
  | 'onnx-community/whisper-large-v3-turbo';

export type SummaryMode = 'extractive' | 'llm';

export type AppStage =
  | 'idle'
  | 'decoding'
  | 'loading-model'
  | 'transcribing'
  | 'diarizing'
  | 'summarizing'
  | 'done'
  | 'error';

export interface TranscriptSegment {
  id: string;
  start: number; // seconds
  end: number; // seconds
  text: string;
  speakerId: string | null; // e.g. 'speaker_0'
  embedding?: number[] | null;
}

export interface SpeakerSample {
  segmentId: string;
  start: number;
  end: number;
  text: string;
  score: number;
}

export interface SpeakerProfile {
  id: string; // 'speaker_0', 'speaker_1', ...
  defaultLabel: string; // 'Voz 1', 'Voz 2', ...
  customName: string; // User-assigned name (empty if not renamed)
  color: string;
  textColor: string;
  segmentCount: number;
  totalDuration: number; // seconds
  samples: SpeakerSample[];
}

export interface ModelOption {
  id: ModelId;
  name: string;
  badge: string;
  sizeLabel: string;
  description: string;
  recommended?: boolean;
  webgpuPreferred?: boolean;
}

export interface LanguageOption {
  code: string; // 'auto' or whisper language name ('spanish', 'english', etc.)
  label: string;
  flag: string;
}

export interface DecodedAudioMeta {
  fileName: string;
  fileSize: number;
  duration: number;
  engine: 'web-audio' | 'ffmpeg' | 'demo';
  waveformPeaks: number[];
}

export interface DownloadFileProgress {
  file: string;
  progress: number; // 0..100
  loaded?: number;
  total?: number;
}

export interface WorkerProgressEvent {
  type: 'progress';
  stage: 'loading-model' | 'transcribing' | 'diarizing' | 'summarizing';
  percent: number;
  message: string;
  detail?: string;
  downloadFile?: DownloadFileProgress;
  partialSegments?: TranscriptSegment[];
}

export interface WorkerTranscribeResult {
  type: 'transcribe-complete';
  segments: TranscriptSegment[];
  detectedLanguage?: string;
  backend: 'webgpu' | 'wasm';
}

export interface WorkerSummaryResult {
  type: 'summary-complete';
  summary: string;
  mode: SummaryMode;
}

export interface WorkerCancelledEvent {
  type: 'cancelled';
}

export interface WorkerErrorEvent {
  type: 'error';
  message: string;
}

export interface WorkerReadyEvent {
  type: 'capabilities';
  hasWebGPU: boolean;
  hasF16: boolean;
}

export type WorkerOutboundMessage =
  | WorkerReadyEvent
  | WorkerProgressEvent
  | WorkerTranscribeResult
  | WorkerSummaryResult
  | WorkerCancelledEvent
  | WorkerErrorEvent;

export interface TranscribeJobPayload {
  type: 'transcribe';
  audio: Float32Array;
  modelId: ModelId;
  language: string; // 'auto' or whisper language name
  enableDiarization: boolean;
}

export interface SummarizeJobPayload {
  type: 'summarize';
  transcriptText: string;
  languageHint: string;
}

export interface CancelJobPayload {
  type: 'cancel';
}

export interface CheckCapabilitiesPayload {
  type: 'check-capabilities';
}

export type WorkerInboundMessage =
  | CheckCapabilitiesPayload
  | TranscribeJobPayload
  | SummarizeJobPayload
  | CancelJobPayload;
