import type { LanguageOption, ModelOption } from './types';

export const APP_NAME = 'QueConaDixo';
export const SAMPLE_RATE = 16000;
export const NOS_GALICIAN_MODEL_ID =
  'onnx-community/whisper-large-v3-turbo-gl-v1.0-ONNX' as const;

export const MODEL_OPTIONS: ModelOption[] = [
  {
    id: NOS_GALICIAN_MODEL_ID,
    name: 'PROXECTO NÓS',
    badge: 'GALEGO NATIVO ★',
    sizeLabel: '~600 MB',
    description: 'Adestrado en galego oral real (Proxecto Nós / ALIA). O mellor para galego.',
    recommended: true,
    webgpuPreferred: true,
  },
  {
    id: 'onnx-community/whisper-tiny',
    name: 'RÁPIDO',
    badge: 'TINY',
    sizeLabel: '~75 MB',
    description: 'Vuela en móviles y portátiles viejos. Ideal para notas claras.',
  },
  {
    id: 'onnx-community/whisper-base',
    name: 'EQUILIBRADO',
    badge: 'BASE ★',
    sizeLabel: '~145 MB',
    description: 'El punto dulce para notas de 1h y webinars. Rápido y fiable.',
    recommended: true,
  },
  {
    id: 'onnx-community/whisper-small',
    name: 'PRECISO',
    badge: 'SMALL',
    sizeLabel: '~290 MB',
    description: 'Mejor con acentos, términos técnicos y ruido de fondo.',
  },
  {
    id: 'onnx-community/whisper-large-v3-turbo',
    name: 'BESTIA',
    badge: 'TURBO V3',
    sizeLabel: '~600 MB',
    description: 'Máxima precisión multilingüe. Mejor en PC con WebGPU.',
    webgpuPreferred: true,
  },
];

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'galician', label: 'Galego', flag: '🌊' },
  { code: 'spanish', label: 'Español', flag: '🇪🇸' },
  { code: 'english', label: 'English', flag: '🇬🇧' },
  { code: 'portuguese', label: 'Português', flag: '🇵🇹' },
  { code: 'catalan', label: 'Català', flag: '🟨' },
  { code: 'basque', label: 'Euskara', flag: '🟩' },
  { code: 'french', label: 'Français', flag: '🇫🇷' },
  { code: 'german', label: 'Deutsch', flag: '🇩🇪' },
  { code: 'italian', label: 'Italiano', flag: '🇮🇹' },
  { code: 'japanese', label: '日本語', flag: '🇯🇵' },
  { code: 'chinese', label: '中文', flag: '🇨🇳' },
];

export const SPEAKER_PALETTE: Array<{ bg: string; text: string }> = [
  { bg: '#FFE500', text: '#111111' }, // Acid Yellow
  { bg: '#FF4D2E', text: '#FFFFFF' }, // Punchy Vermilion
  { bg: '#2D5BFF', text: '#FFFFFF' }, // Electric Cobalt
  { bg: '#00DF82', text: '#111111' }, // Acid Mint
  { bg: '#FF66B2', text: '#111111' }, // Bubblegum Pink
  { bg: '#A57BFF', text: '#111111' }, // Bold Lilac
  { bg: '#FF9900', text: '#111111' }, // Vivid Orange
  { bg: '#00D4FF', text: '#111111' }, // Cyan Pop
];

export const ACCEPTED_EXTENSIONS = [
  '.mp3',
  '.wav',
  '.m4a',
  '.ogg',
  '.opus',
  '.flac',
  '.aac',
  '.wma',
  '.mp4',
  '.mov',
  '.mkv',
  '.webm',
  '.avi',
];

export const ACCEPTED_MIME_STRING =
  'audio/*,video/*,.mp3,.wav,.m4a,.ogg,.opus,.flac,.aac,.wma,.mp4,.mov,.mkv,.webm,.avi';
