import type { ModelId } from './types';

export type UiLang = 'gl' | 'es';
export type UiMode = 'lerdo' | 'pro';

export interface UiStrings {
  privacyStripLeft: string;
  subtitle: string;
  badgePrivate: string;
  badgeWebGpu: string;
  badgeCpu: string;
  demoButton: string;
  demoButtonTitle: string;
  langLabel: string;
  modeLabel: string;
  modeLerdo: string;
  modePro: string;
  modeLerdoHint: string;
  modeProHint: string;

  // Step 01 - Upload
  step1Title: string;
  changeFile: string;
  decodingTitle: string;
  decodingDefault: string;
  dropTitle: string;
  dropSub: string;
  chooseFile: string;
  metaDuration: string;
  metaSize: string;
  engineFfmpeg: string;
  engineDemo: string;
  engineWebAudio: string;

  // Step 02 - Lerdo mode
  lerdoHeader: string;
  lerdoBadge: string;
  lerdoIntro: string;
  lerdoIntroMobile: string;
  mobileNoticeTitle: string;
  mobileNoticeBody: string;
  galicianModelWarningTitle: string;
  galicianModelWarningBody: string;
  lerdoVoicesTitle: string;
  lerdoVoicesSub: string;
  lerdoCta: string;
  lerdoCtaBusy: string;
  lerdoSwitchToPro: string;

  // Step 02 - Pro mode
  proHeader: string;
  proBadge: string;
  audioLangLabel: string;
  backendLabel: string;
  backendAuto: string;
  backendWasm: string;
  backendWebGpu: string;
  tipLabel: string;
  tipWebGpu: string;
  tipCpu: string;
  modelSectionLabel: string;
  models: Record<
    ModelId,
    { name: string; badge: string; description: string }
  >;
  proVoicesTitle: string;
  proVoicesSub: string;
  proCta: string;
  proCtaBusy: string;
  speakerTargetAuto: string;
  speakerTargetN: (n: number) => string;

  // Progress
  stageDecoding: string;
  stageLoading: string;
  stageTranscribing: string;
  stageDiarizing: string;
  stageDefault: string;
  cancelBtn: string;
  cancelledMsg: string;
  etaRemaining: (clock: string) => string;
  stallRescueHint: string;
  stallRescueBtn: string;
  webgpuTimeoutFallback: string;
  initWhisperMsg: string;
  initWhisperDetail: string;

  // Step 03 - Speakers
  speakersTitle: (count: number) => string;
  reclusterLabel: string;
  reclusterTitle: string;
  speakersIntro: string;
  speakerDefaultLabel: (n: number) => string;
  speakerNameLabel: (defaultLabel: string) => string;
  speakerNamePlaceholder: string;
  listenVoice: string;
  pauseVoice: string;
  anotherClip: string;
  anotherClipTitle: string;
  sampleLabel: (idx: number, total: number) => string;

  // Step 04 - Transcript
  transcriptTitle: (count: number) => string;
  transcriptBadge: string;
  copySrt: string;
  copiedSrt: string;
  downloadSrt: string;
  downloadTxtSrt: string;
  exportSameNote: string;
  searchPlaceholder: string;
  viewInteractive: string;
  viewRawSrt: string;
  searchEmpty: (query: string) => string;
  playSegmentTitle: string;

  // Footer & errors
  footerLeft: string;
  footerRight: string;
  errorDecodeFallback: string;
  errorWorkerFallback: string;
}

export const UI_STRINGS: Record<UiLang, UiStrings> = {
  gl: {
    privacyStripLeft:
      '100% LOCAL · CERO SERVIDORES · OS TEUS AUDIOS NON SAEN DO TEU APARELLO (PARA QUE QUERO EU ESA PORQUERÍA?)',
    subtitle:
      'Para esas notas de voz de 47 minutos que ninguén ten tempo de escoitar. Todo no teu navegador, sen subir nada a ningunha nube sospeitosa.',
    badgePrivate: 'SEN SUBIR NADA',
    badgeWebGpu: 'WEBGPU A TOPE',
    badgeCpu: 'MODO CPU (CON CALMA)',
    demoButton: 'PROBAR DEMO 3 VOCES',
    demoButtonTitle:
      'Carga unha conversa de mentira con 3 voces para fedellar na app ao instante',
    langLabel: 'IDIOMA',
    modeLabel: 'MODO',
    modeLerdo: 'LERDO',
    modePro: 'PRO',
    modeLerdoHint: 'Modo sen pensar: soltas o audio e a correr',
    modeProHint: 'Modo con tódolos botóns para quen controla o cotarro',

    step1Title: 'SOLTA AQUÍ A CHAPA',
    changeFile: 'OUTRO ARQUIVO',
    decodingTitle: 'MASTIGANDO O AUDIO NO TEU EQUIPO...',
    decodingDefault: 'Preparando pista de audio a 16 kHz...',
    dropTitle: 'ARRASTRA O AUDIO OU VÍDEO AQUÍ',
    dropSub:
      'Notas de voz eternas de WhatsApp, webinars soporíferos ou vídeos do móbil. Non subimos nada, todo cocíñase na túa máquina.',
    chooseFile: 'ELIXIR AUDIO OU VÍDEO',
    metaDuration: 'DURACIÓN',
    metaSize: 'PESO',
    engineFfmpeg: 'MOTOR: FFMPEG LOCAL',
    engineDemo: 'ARQUIVO DEMO',
    engineWebAudio: 'MOTOR: WEB AUDIO NATIVO',

    lerdoHeader: 'DÁLLE AO BOTÓN E A CORRER',
    lerdoBadge: 'MODO LERDO · CERO COMPLICACIÓNS',
    lerdoIntro:
      'En ordenador usamos automaticamente o modelo nativo de Proxecto Nós para galego (e PRECISO/EQUILIBRADO para outros idiomas). Escolle o idioma e dálle caña:',
    lerdoIntroMobile:
      'Escolle o idioma no que falan no audio, decide se queres separar voces e dálle caña:',
    mobileNoticeTitle: 'OLLO: ESTÁS NO MÓBIL',
    mobileNoticeBody:
      'No móbil non cabe o modelo de Proxecto Nós e usamos un motor lixeiro. As versións que non son Proxecto Nós NON son válidas para audios nin vídeos en galego: para galego ábreo sempre nun ordenador.',
    galicianModelWarningTitle: 'AVISO PARA GALEGO',
    galicianModelWarningBody:
      'As versións que non son PROXECTO NÓS non son válidas para audios ou vídeos en galego (mesturan portuñol e estragan palabras). Escolle PROXECTO NÓS arriba para transcribir galego coma Deus manda.',
    lerdoVoicesTitle: 'SEPARAR VARIAS VOCES',
    lerdoVoicesSub:
      'Por se falaban varios e queres escoitar un anaco de cada un para poñerlle nome.',
    lerdoCta: 'TRANSCRIBIR XA!',
    lerdoCtaBusy: 'TRABALLANDO EN LOCAL... PACIENCIA',
    lerdoSwitchToPro:
      'Botas de menos tocar botóns de modelo ou idioma? Cambia a modo PRO arriba.',

    proHeader: 'PANEL DE MANDO (MODO PRO)',
    proBadge: 'O MODELO BÁIXASE SÓ A 1ª VEZ',
    audioLangLabel: 'Idioma do audio / vídeo',
    backendLabel: 'Motor de procesamento',
    backendAuto: 'AUTO (RECOMENDADO)',
    backendWasm: 'CPU / WASM (MÁIS ESTABLE)',
    backendWebGpu: 'WEBGPU (PC CON GPU)',
    tipLabel: 'Consello para chapas de 1 hora',
    tipWebGpu:
      'Tes WebGPU aceso: en PC podes subir a PRECISO ou BESTIA sen medo. No móbil mellor RÁPIDO ou EQUILIBRADO.',
    tipCpu:
      'No móbil tira de RÁPIDO ou EQUILIBRADO. En PC sen WebGPU, EQUILIBRADO ou PRECISO dan o mellor balance.',
    modelSectionLabel: 'Calidade do motor Whisper (local)',
    models: {
      'onnx-community/whisper-large-v3-turbo-gl-v1.0-ONNX': {
        name: 'PROXECTO NÓS',
        badge: 'GALEGO NATIVO ★',
        description:
          'Modelo oficial en galego do Proxecto Nós (ALIA). Sen portuñol nin chapuzas. Só para galego.',
      },
      'onnx-community/whisper-tiny': {
        name: 'RÁPIDO',
        badge: 'TINY',
        description:
          'Voa en móbiles e portátiles que xa piden xubilación. Ideal para audios clariños.',
      },
      'onnx-community/whisper-base': {
        name: 'EQUILIBRADO',
        badge: 'BASE ★',
        description:
          'O punto doce para notas de 1h e webinars. Rápido e non fai o ridículo.',
      },
      'onnx-community/whisper-small': {
        name: 'PRECISO',
        badge: 'SMALL',
        description:
          'Mellor con acentos pechados, tecnicismos e barullo de cafetería.',
      },
      'onnx-community/whisper-large-v3-turbo': {
        name: 'BESTIA',
        badge: 'TURBO V3',
        description:
          'Artillería pesada multilingüe. Mellor en PC con WebGPU se non queres quentar café co portátil.',
      },
    },
    proVoicesTitle: 'IDENTIFICAR VARIAS VOCES',
    proVoicesSub:
      'Detecta quen fala en cada momento e déixache escoitar un anaco de cada voz para poñerlle nome.',
    proCta: 'TRANSCRIBIR AGORA EN LOCAL',
    proCtaBusy: 'PROCESANDO EN LOCAL...',
    speakerTargetAuto: 'AUTO',
    speakerTargetN: (n) => `${n} VOCES`,

    stageDecoding: 'EXTRAENDO AUDIO LOCAL',
    stageLoading: 'BAIXANDO MODELO (CACHÉ LOCAL)',
    stageTranscribing: 'TRANSCRIBINDO A CHAPA',
    stageDiarizing: 'SEPARANDO AS VOCES',
    stageDefault: 'PROCESANDO',
    cancelBtn: 'PARAR ISTO',
    cancelledMsg: 'Proceso cancelado. Aquí non pasou nada.',
    etaRemaining: (clock) => `~${clock} restantes`,
    stallRescueHint: 'Este bloque está tardando demasiado. Podes saltar ao modo rápido en CPU:',
    stallRescueBtn: 'REINICIAR EN MODO RÁPIDO (CPU)',
    webgpuTimeoutFallback:
      'WebGPU quedou atascado neste navegador (>45s sen avanzar). Cambiando automaticamente a CPU/WASM...',
    initWhisperMsg: 'Arrancando o motor Whisper no teu navegador...',
    initWhisperDetail: 'Sen subir nin un byte a Internet',

    speakersTitle: (count) =>
      `QUEN É QUEN? (${count} ${count === 1 ? 'VOZ DETECTADA' : 'VOCES DETECTADAS'})`,
    reclusterLabel: 'REAGRUPAR VOCES:',
    reclusterTitle: 'Reagrupa ao instante sen volver transcribir',
    speakersIntro:
      'Escoita un anaco ou le o que soltou cada persoa e ponlle nome. Ao escribir aquí, actualízase todo ao instante (SRT, TXT e portapapeis).',
    speakerDefaultLabel: (n) => `Voz ${n}`,
    speakerNameLabel: (defaultLabel) => `Nome para ${defaultLabel}`,
    speakerNamePlaceholder: 'Ex: Avoa, Xoán, O Pesado do Webinar...',
    listenVoice: 'ESCOITAR VOZ',
    pauseVoice: 'PAUSAR',
    anotherClip: 'OUTRO ANACO',
    anotherClipTitle: 'Escoitar outro trociño desta mesma persoa',
    sampleLabel: (idx, total) => `Mostra ${idx}/${total}`,

    transcriptTitle: (count) => `AQUÍ TES A TRANSCRICIÓN (${count} BLOQUES)`,
    transcriptBadge: 'FORMATO UNIFICADO SRT',
    copySrt: 'COPIAR TODO',
    copiedSrt: 'COPIADO!',
    downloadSrt: 'DESCARGAR .SRT',
    downloadTxtSrt: 'DESCARGAR .TXT (CON MARCAS SRT)',
    exportSameNote: 'MESMO CONTIDO EN .SRT, .TXT E PORTAPAPEIS',
    searchPlaceholder: 'Buscar palabra ou persoa...',
    viewInteractive: 'VISTA INTERACTIVA',
    viewRawSrt: 'VISTA SRT EXACTA',
    searchEmpty: (q) => `Non aparece nada con «${q}». Igual dixérono doutra maneira.`,
    playSegmentTitle: 'Escoitar este anaco',

    footerLeft: 'Proxecto Nós + Whisper + WavLM + FFmpeg correndo no teu navegador',
    footerRight: 'CERO SUBIDAS · CERO CONTAS · CERO SERVIDORES',
    errorDecodeFallback: 'Non puidemos ler ese arquivo de audio ou vídeo.',
    errorWorkerFallback: 'Algo petou no motor local de IA.',
  },

  es: {
    privacyStripLeft:
      '100% LOCAL · CERO SERVIDORES · TUS AUDIOS NO SALEN DE TU EQUIPO (¿PARA QUÉ QUIERO YO ESA PORQUERÍA?)',
    subtitle:
      'Para esas notas de voz de 47 minutos que nadie tiene paciencia para escuchar. Todo en tu navegador, sin subir nada a ninguna nube sospechosa.',
    badgePrivate: 'SIN SUBIR NADA',
    badgeWebGpu: 'WEBGPU A TOPE',
    badgeCpu: 'MODO CPU (CON CALMA)',
    demoButton: 'PROBAR DEMO 3 VOCES',
    demoButtonTitle:
      'Carga una conversación de ejemplo con 3 voces para trastear la app al instante',
    langLabel: 'IDIOMA',
    modeLabel: 'MODO',
    modeLerdo: 'LERDO',
    modePro: 'PRO',
    modeLerdoHint: 'Modo sin pensar: sueltas el audio y a correr',
    modeProHint: 'Modo con todos los botones para quien controla el cotarro',

    step1Title: 'SUELTA AQUÍ LA CHAPA',
    changeFile: 'OTRO ARCHIVO',
    decodingTitle: 'MASTICANDO EL AUDIO EN TU EQUIPO...',
    decodingDefault: 'Preparando pista de audio a 16 kHz...',
    dropTitle: 'ARRASTRA EL AUDIO O VÍDEO AQUÍ',
    dropSub:
      'Notas de voz eternas de WhatsApp, webinars soporíferos o vídeos del móvil. No subimos nada, todo se cocina en tu máquina.',
    chooseFile: 'ELEGIR AUDIO O VÍDEO',
    metaDuration: 'DURACIÓN',
    metaSize: 'PESO',
    engineFfmpeg: 'MOTOR: FFMPEG LOCAL',
    engineDemo: 'ARCHIVO DEMO',
    engineWebAudio: 'MOTOR: WEB AUDIO NATIVO',

    lerdoHeader: 'DALE AL BOTÓN Y A CORRER',
    lerdoBadge: 'MODO LERDO · CERO COMPLICACIONES',
    lerdoIntro:
      'En ordenador usamos automáticamente el modelo nativo de Proxecto Nós para gallego (y PRECISO/EQUILIBRADO para otros idiomas). Elige el idioma y dale caña:',
    lerdoIntroMobile:
      'Elige el idioma en el que hablan en el audio, decide si quieres separar voces y dale caña:',
    mobileNoticeTitle: 'OJO: ESTÁS EN EL MÓVIL',
    mobileNoticeBody:
      'En el móvil no cabe el modelo de Proxecto Nós y usamos un motor ligero. Las versiones que no son Proxecto Nós NO son válidas para audios ni vídeos en gallego: para gallego ábrelo siempre en un ordenador.',
    galicianModelWarningTitle: 'AVISO PARA GALLEGO',
    galicianModelWarningBody:
      'Las versiones que no son PROXECTO NÓS no son válidas para audios o vídeos en gallego (mezclan portuñol y destrozan palabras). Elige PROXECTO NÓS arriba para transcribir gallego como es debido.',
    lerdoVoicesTitle: 'SEPARAR VARIAS VOCES',
    lerdoVoicesSub:
      'Por si hablaban varios y quieres escuchar un trocito de cada uno para ponerle nombre.',
    lerdoCta: '¡TRANSCRIBIR YA!',
    lerdoCtaBusy: 'TRABAJANDO EN LOCAL... PACIENCIA',
    lerdoSwitchToPro:
      '¿Echas de menos tocar botones de modelo o idioma? Cambia a modo PRO arriba.',

    proHeader: 'PANEL DE MANDO (MODO PRO)',
    proBadge: 'EL MODELO SE BAJA SOLO LA 1ª VEZ',
    audioLangLabel: 'Idioma del audio / vídeo',
    backendLabel: 'Motor de procesamiento',
    backendAuto: 'AUTO (RECOMENDADO)',
    backendWasm: 'CPU / WASM (MÁS ESTABLE)',
    backendWebGpu: 'WEBGPU (PC CON GPU)',
    tipLabel: 'Consejo para chapas de 1 hora',
    tipWebGpu:
      'Tienes WebGPU encendido: en PC puedes subir a PRECISO o BESTIA sin miedo. En móvil mejor RÁPIDO o EQUILIBRADO.',
    tipCpu:
      'En móvil tira de RÁPIDO o EQUILIBRADO. En PC sin WebGPU, EQUILIBRADO o PRECISO dan el mejor balance.',
    modelSectionLabel: 'Calidad del motor Whisper (local)',
    models: {
      'onnx-community/whisper-large-v3-turbo-gl-v1.0-ONNX': {
        name: 'PROXECTO NÓS',
        badge: 'GALLEGO NATIVO ★',
        description:
          'Modelo oficial en gallego de Proxecto Nós (ALIA). Sin portuñol ni chapuzas. Solo para gallego.',
      },
      'onnx-community/whisper-tiny': {
        name: 'RÁPIDO',
        badge: 'TINY',
        description:
          'Vuela en móviles y portátiles que ya piden jubilación. Ideal para audios claritos.',
      },
      'onnx-community/whisper-base': {
        name: 'EQUILIBRADO',
        badge: 'BASE ★',
        description:
          'El punto dulce para notas de 1h y webinars. Rápido y no hace el ridículo.',
      },
      'onnx-community/whisper-small': {
        name: 'PRECISO',
        badge: 'SMALL',
        description:
          'Mejor con acentos cerrados, tecnicismos y barullo de cafetería.',
      },
      'onnx-community/whisper-large-v3-turbo': {
        name: 'BESTIA',
        badge: 'TURBO V3',
        description:
          'Artillería pesada multilingüe. Mejor en PC con WebGPU si no quieres calentar café con el portátil.',
      },
    },
    proVoicesTitle: 'IDENTIFICAR VARIAS VOCES',
    proVoicesSub:
      'Detecta quién habla en cada momento y te deja escuchar un trocito de cada voz para ponerle nombre.',
    proCta: 'TRANSCRIBIR AHORA EN LOCAL',
    proCtaBusy: 'PROCESANDO EN LOCAL...',
    speakerTargetAuto: 'AUTO',
    speakerTargetN: (n) => `${n} VOCES`,

    stageDecoding: 'EXTRAYENDO AUDIO LOCAL',
    stageLoading: 'BAJANDO MODELO (CACHÉ LOCAL)',
    stageTranscribing: 'TRANSCRIBIENDO LA CHAPA',
    stageDiarizing: 'SEPARANDO LAS VOCES',
    stageDefault: 'PROCESANDO',
    cancelBtn: 'PARAR ESTO',
    cancelledMsg: 'Proceso cancelado. Aquí no ha pasado nada.',
    etaRemaining: (clock) => `~${clock} restantes`,
    stallRescueHint: 'Este bloque está tardando demasiado. Puedes saltar al modo rápido en CPU:',
    stallRescueBtn: 'REINICIAR EN MODO RÁPIDO (CPU)',
    webgpuTimeoutFallback:
      'WebGPU se quedó atascado en este navegador (>45s sin avanzar). Cambiando automáticamente a CPU/WASM...',
    initWhisperMsg: 'Arrancando el motor Whisper en tu navegador...',
    initWhisperDetail: 'Sin subir ni un byte a Internet',

    speakersTitle: (count) =>
      `¿QUIÉN ES QUIÉN? (${count} ${count === 1 ? 'VOZ DETECTADA' : 'VOCES DETECTADAS'})`,
    reclusterLabel: 'REAGRUPAR VOCES:',
    reclusterTitle: 'Reagrupa al instante sin volver a transcribir',
    speakersIntro:
      'Escucha un trocito o lee lo que soltó cada persona y ponle nombre. Al escribir aquí, se actualiza todo al instante (SRT, TXT y portapapeles).',
    speakerDefaultLabel: (n) => `Voz ${n}`,
    speakerNameLabel: (defaultLabel) => `Nombre para ${defaultLabel}`,
    speakerNamePlaceholder: 'Ej: Abuela, Carlos, El Pesado del Webinar...',
    listenVoice: 'ESCUCHAR VOZ',
    pauseVoice: 'PAUSAR',
    anotherClip: 'OTRO FRAGMENTO',
    anotherClipTitle: 'Escuchar otro trocito de esta misma persona',
    sampleLabel: (idx, total) => `Muestra ${idx}/${total}`,

    transcriptTitle: (count) => `AQUÍ TIENES LA TRANSCRIPCIÓN (${count} BLOQUES)`,
    transcriptBadge: 'FORMATO UNIFICADO SRT',
    copySrt: 'COPIAR TODO',
    copiedSrt: '¡COPIADO!',
    downloadSrt: 'DESCARGAR .SRT',
    downloadTxtSrt: 'DESCARGAR .TXT (CON MARCAS SRT)',
    exportSameNote: 'MISMO CONTENIDO EN .SRT, .TXT Y PORTAPAPELES',
    searchPlaceholder: 'Buscar palabra o persona...',
    viewInteractive: 'VISTA INTERACTIVA',
    viewRawSrt: 'VISTA SRT EXACTA',
    searchEmpty: (q) => `No aparece nada con «${q}». Igual lo dijeron de otra manera.`,
    playSegmentTitle: 'Escuchar este fragmento',

    footerLeft: 'Proxecto Nós + Whisper + WavLM + FFmpeg corriendo en tu navegador',
    footerRight: 'CERO SUBIDAS · CERO CUENTAS · CERO SERVIDORES',
    errorDecodeFallback: 'No pudimos leer ese archivo de audio o vídeo.',
    errorWorkerFallback: 'Algo petó en el motor local de IA.',
  },
};
