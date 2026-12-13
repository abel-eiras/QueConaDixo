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
  lerdoVoicesTitle: string;
  lerdoVoicesSub: string;
  lerdoSummaryTitle: string;
  lerdoSummarySub: string;
  lerdoCta: string;
  lerdoCtaBusy: string;
  lerdoSwitchToPro: string;

  // Step 02 - Pro mode
  proHeader: string;
  proBadge: string;
  audioLangLabel: string;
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
  proSummaryTitle: string;
  proSummarySub: string;
  summaryOptInstant: string;
  summaryOptLlm: string;
  proCta: string;
  proCtaBusy: string;
  speakerTargetAuto: string;
  speakerTargetN: (n: number) => string;

  // Progress
  stageDecoding: string;
  stageLoading: string;
  stageTranscribing: string;
  stageDiarizing: string;
  stageSummarizing: string;
  stageDefault: string;
  cancelBtn: string;
  cancelledMsg: string;
  initWhisperMsg: string;
  initWhisperDetail: string;
  initSummaryMsg: string;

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

  // Step 05 - Summary
  summaryTitle: string;
  summaryBtnExtractive: string;
  summaryBtnLlm: string;
  summaryEmptyPrompt: string;
  summaryGenInstant: string;
  summaryGenLlm: string;
  copySummary: string;
  copiedSummary: string;
  downloadSummary: string;
  summaryModeLabel: string;
  summaryModeLlm: string;
  summaryModeExtractive: string;

  // Summary output headings (plain text)
  sumHeadingGeneral: string;
  sumTopicsPrefix: string;
  sumSpeakersPrefix: string;
  sumHeadingKeyPoints: string;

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
      'Xa escollemos por ti o idioma automático e o motor equilibrado para que non teñas que pensar. Marca se queres extras e dálle caña:',
    lerdoVoicesTitle: 'SEPARAR VARIAS VOCES',
    lerdoVoicesSub:
      'Por se falaban varios e queres escoitar un anaco de cada un para poñerlle nome.',
    lerdoSummaryTitle: 'FAIME TAMÉN UN RESUMO',
    lerdoSummarySub:
      'Texto plano sen horas nin rollos, listo para copiar ou baixar en .txt.',
    lerdoCta: 'TRANSCRIBIR XA!',
    lerdoCtaBusy: 'TRABALLANDO EN LOCAL... PACIENCIA',
    lerdoSwitchToPro:
      'Botas de menos tocar botóns de modelo, idioma ou IA? Cambia a modo PRO arriba.',

    proHeader: 'PANEL DE MANDO (MODO PRO)',
    proBadge: 'O MODELO BÁIXASE SÓ A 1ª VEZ',
    audioLangLabel: 'Idioma do audio / vídeo',
    tipLabel: 'Consello para chapas de 1 hora',
    tipWebGpu:
      'Tes WebGPU aceso: en PC podes subir a PRECISO ou BESTIA sen medo. No móbil mellor RÁPIDO ou EQUILIBRADO.',
    tipCpu:
      'No móbil tira de RÁPIDO ou EQUILIBRADO. En PC sen WebGPU, EQUILIBRADO ou PRECISO dan o mellor balance.',
    modelSectionLabel: 'Calidade do motor Whisper (local)',
    models: {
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
    proSummaryTitle: 'INCLUÍR RESUMO (TXT PLANO)',
    proSummarySub:
      'Xera un resumo sen marcas de tempo listo para copiar ou descargar á parte en .txt.',
    summaryOptInstant: 'INSTANTÁNEO (0 MB)',
    summaryOptLlm: 'IA LOCAL QWEN2.5 (~380 MB)',
    proCta: 'TRANSCRIBIR AGORA EN LOCAL',
    proCtaBusy: 'PROCESANDO EN LOCAL...',
    speakerTargetAuto: 'AUTO',
    speakerTargetN: (n) => `${n} VOCES`,

    stageDecoding: 'EXTRAENDO AUDIO LOCAL',
    stageLoading: 'BAIXANDO MODELO (CACHÉ LOCAL)',
    stageTranscribing: 'TRANSCRIBINDO A CHAPA',
    stageDiarizing: 'SEPARANDO AS VOCES',
    stageSummarizing: 'COCIÑANDO O RESUMO LOCAL',
    stageDefault: 'PROCESANDO',
    cancelBtn: 'PARAR ISTO',
    cancelledMsg: 'Proceso cancelado. Aquí non pasou nada.',
    initWhisperMsg: 'Arrancando o motor Whisper no teu navegador...',
    initWhisperDetail: 'Sen subir nin un byte a Internet',
    initSummaryMsg: 'Preparando resumo con IA local (Qwen2.5)...',

    speakersTitle: (count) =>
      `QUEN É QUEN? (${count} ${count === 1 ? 'VOZ DETECTADA' : 'VOCES DETECTADAS'})`,
    reclusterLabel: 'REAGRUPAR VOCES:',
    reclusterTitle: 'Reagrupa ao instante sen volver transcribir',
    speakersIntro:
      'Escoita un anaco ou le o que soltou cada persoa e ponlle nome. Ao escribir aquí, actualízase todo ao instante (SRT, TXT e resumo).',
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

    summaryTitle: 'RESUMO AO GRAO (TEXTO PLANO SEN HORAS)',
    summaryBtnExtractive: 'EXTRACTIVO (0 MB)',
    summaryBtnLlm: 'IA LOCAL QWEN2.5',
    summaryEmptyPrompt:
      'Prefires non ler o testamento enteiro? Sácate un resumo en texto plano sen marcas de tempo:',
    summaryGenInstant: 'XERAR RESUMO INSTANTÁNEO',
    summaryGenLlm: 'XERAR CON IA LOCAL (QWEN2.5)',
    copySummary: 'COPIAR RESUMO',
    copiedSummary: 'RESUMO COPIADO!',
    downloadSummary: 'DESCARGAR RESUMO .TXT',
    summaryModeLabel: 'MODO',
    summaryModeLlm: 'IA LOCAL QWEN2.5',
    summaryModeExtractive: 'EXTRACTIVO INSTANTÁNEO',

    sumHeadingGeneral: 'RESUMO XERAL',
    sumTopicsPrefix: 'Temas principais',
    sumSpeakersPrefix: 'Voces detectadas',
    sumHeadingKeyPoints: 'IDEAS CLAVE',

    footerLeft: 'Whisper + WavLM + Qwen2.5 + FFmpeg correndo no teu navegador',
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
      'Ya hemos elegido por ti el idioma automático y el motor equilibrado para que no tengas que pensar. Marca si quieres extras y dale caña:',
    lerdoVoicesTitle: 'SEPARAR VARIAS VOCES',
    lerdoVoicesSub:
      'Por si hablaban varios y quieres escuchar un trocito de cada uno para ponerle nombre.',
    lerdoSummaryTitle: 'HAZME TAMBIÉN UN RESUMEN',
    lerdoSummarySub:
      'Texto plano sin horas ni rodeos, listo para copiar o descargar en .txt.',
    lerdoCta: '¡TRANSCRIBIR YA!',
    lerdoCtaBusy: 'TRABAJANDO EN LOCAL... PACIENCIA',
    lerdoSwitchToPro:
      '¿Echas de menos tocar botones de modelo, idioma o IA? Cambia a modo PRO arriba.',

    proHeader: 'PANEL DE MANDO (MODO PRO)',
    proBadge: 'EL MODELO SE BAJA SOLO LA 1ª VEZ',
    audioLangLabel: 'Idioma del audio / vídeo',
    tipLabel: 'Consejo para chapas de 1 hora',
    tipWebGpu:
      'Tienes WebGPU encendido: en PC puedes subir a PRECISO o BESTIA sin miedo. En móvil mejor RÁPIDO o EQUILIBRADO.',
    tipCpu:
      'En móvil tira de RÁPIDO o EQUILIBRADO. En PC sin WebGPU, EQUILIBRADO o PRECISO dan el mejor balance.',
    modelSectionLabel: 'Calidad del motor Whisper (local)',
    models: {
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
    proSummaryTitle: 'INCLUIR RESUMEN (TXT PLANO)',
    proSummarySub:
      'Genera un resumen sin marcas de tiempo listo para copiar o descargar aparte en .txt.',
    summaryOptInstant: 'INSTANTÁNEO (0 MB)',
    summaryOptLlm: 'IA LOCAL QWEN2.5 (~380 MB)',
    proCta: 'TRANSCRIBIR AHORA EN LOCAL',
    proCtaBusy: 'PROCESANDO EN LOCAL...',
    speakerTargetAuto: 'AUTO',
    speakerTargetN: (n) => `${n} VOCES`,

    stageDecoding: 'EXTRAYENDO AUDIO LOCAL',
    stageLoading: 'BAJANDO MODELO (CACHÉ LOCAL)',
    stageTranscribing: 'TRANSCRIBIENDO LA CHAPA',
    stageDiarizing: 'SEPARANDO LAS VOCES',
    stageSummarizing: 'COCINANDO EL RESUMEN LOCAL',
    stageDefault: 'PROCESANDO',
    cancelBtn: 'PARAR ESTO',
    cancelledMsg: 'Proceso cancelado. Aquí no ha pasado nada.',
    initWhisperMsg: 'Arrancando el motor Whisper en tu navegador...',
    initWhisperDetail: 'Sin subir ni un byte a Internet',
    initSummaryMsg: 'Preparando resumen con IA local (Qwen2.5)...',

    speakersTitle: (count) =>
      `¿QUIÉN ES QUIÉN? (${count} ${count === 1 ? 'VOZ DETECTADA' : 'VOCES DETECTADAS'})`,
    reclusterLabel: 'REAGRUPAR VOCES:',
    reclusterTitle: 'Reagrupa al instante sin volver a transcribir',
    speakersIntro:
      'Escucha un trocito o lee lo que soltó cada persona y ponle nombre. Al escribir aquí, se actualiza todo al instante (SRT, TXT y resumen).',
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

    summaryTitle: 'RESUMEN AL GRANO (TEXTO PLANO SIN HORAS)',
    summaryBtnExtractive: 'EXTRACTIVO (0 MB)',
    summaryBtnLlm: 'IA LOCAL QWEN2.5',
    summaryEmptyPrompt:
      '¿Prefieres no leerte el testamento entero? Sácate un resumen en texto plano sin marcas de tiempo:',
    summaryGenInstant: 'GENERAR RESUMEN INSTANTÁNEO',
    summaryGenLlm: 'GENERAR CON IA LOCAL (QWEN2.5)',
    copySummary: 'COPIAR RESUMEN',
    copiedSummary: '¡RESUMEN COPIADO!',
    downloadSummary: 'DESCARGAR RESUMEN .TXT',
    summaryModeLabel: 'MODO',
    summaryModeLlm: 'IA LOCAL QWEN2.5',
    summaryModeExtractive: 'EXTRACTIVO INSTANTÁNEO',

    sumHeadingGeneral: 'RESUMEN GENERAL',
    sumTopicsPrefix: 'Temas principales',
    sumSpeakersPrefix: 'Participantes detectados',
    sumHeadingKeyPoints: 'IDEAS CLAVE',

    footerLeft: 'Whisper + WavLM + Qwen2.5 + FFmpeg corriendo en tu navegador',
    footerRight: 'CERO SUBIDAS · CERO CUENTAS · CERO SERVIDORES',
    errorDecodeFallback: 'No pudimos leer ese archivo de audio o vídeo.',
    errorWorkerFallback: 'Algo petó en el motor local de IA.',
  },
};
