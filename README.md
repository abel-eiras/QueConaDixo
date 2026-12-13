# QueConaDixo

**Transcritor local 100 % no teu navegador para esas notas de voz de 47 minutos e webinars eternos que ninguén ten tempo de escoitar.**

👉 **Úsao directamente aquí:** https://abel-eiras.github.io/QueConaDixo/

---

## Que fai (e por que mola)

- **100 % privado e local:** os teus audios e vídeos **non se suben a ningún servidor** (para que quero eu esa porquería?). Os modelos de IA báixanse unha única vez á caché do teu navegador e a partir de aí funcionan incluso sen conexión.
- **Múltiples formatos de audio e vídeo:** decodificación rápida nativa (`mp3`, `m4a`, `wav`, `ogg`, `opus` de WhatsApp, `mp4`, `webm`, `flac`) con respaldo automático de **FFmpeg.wasm** en local para formatos máis raros (`mkv`, `avi`, `mov`, `wma`…).
- **Galego nativo con Proxecto Nós:** en ordenador, ao escoller **Galego** emprega automaticamente o modelo oficial **`proxectonos/whisper-large-v3-turbo-gl-v1.0`** (convertido a ONNX en `onnx-community/whisper-large-v3-turbo-gl-v1.0-ONNX`, licenza Apache 2.0, Proxecto Nós / ALIA). Para o resto de idiomas usa os modelos multilingües de Whisper ONNX.
- **Multilingüe e preparado para chapas longas (1 h+):** corre no navegador con `@huggingface/transformers` acelerado por **WebGPU** ou **CPU/WASM multifío** por bloques de 30 s, con tempo estimado en directo e cancelación inmediata.
- **Identificación de varias voces (diarización):** extrae huellas de voz con **WavLM** e agrupa quen fala en cada momento. Por cada voz detectada podes **escoitar un anaco real do audio**, ler o que dixo e poñerlle o seu nome real (actualízase todo ao instante).
- **Dous modos de uso (`LERDO` e `PRO`):**
  - **🐣 LERDO (por defecto):** soltas o arquivo, escolles o idioma no que falan, decides se queres separar voces e dálle ao botón. Cero complicacións.
  - **🎛️ PRO:** panel completo para elixir idioma do audio, motor (`AUTO`, `CPU/WASM`, `WebGPU`), tamaño do modelo Whisper (`Tiny`, `Base`, `Small`, `Large v3 Turbo`), reagrupado instantáneo do número de voces e vista SRT exacta.
- **Dous idiomas de interface:** **Galego** (por defecto) e **Español**.
- **Exportación unificada baseada en SRT:**
  - Copiar ao portapapeis (listo para levar á túa IA favorita)
  - Descargar `.srt`
  - Descargar `.txt` (exactamente o mesmo contido coas marcas de tempo SRT)

---

## Desenvolvemento en local

```bash
npm install
npm run dev
```

Para executar os tests e xerar a compilación estática:

```bash
npm test
npm run build
```

---

## Publicación en GitHub Pages

O proxecto inclúe o workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), que compila e desprega automaticamente o cartafol `dist/` en GitHub Pages con cada `push` na rama `main`.
