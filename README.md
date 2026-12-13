# QueConaDixo

**Transcritor local 100 % no teu navegador para esas notas de voz de 47 minutos e webinars eternos que ninguén ten tempo de escoitar.**

👉 **Úsao directamente aquí:** https://abel-eiras.github.io/QueConaDixo/

---

## Que fai (e por que mola)

- **100 % privado e local:** os teus audios e vídeos **non se suben a ningún servidor** (para que quero eu esa porquería?). Os modelos de IA báixanse unha única vez á caché do teu navegador e a partir de aí funcionan incluso sen conexión.
- **Múltiples formatos de audio e vídeo:** decodificación rápida nativa (`mp3`, `m4a`, `wav`, `ogg`, `opus` de WhatsApp, `mp4`, `webm`, `flac`) con respaldo automático de **FFmpeg.wasm** en local para formatos máis raros (`mkv`, `avi`, `mov`, `wma`…).
- **Multilingüe e preparado para chapas longas (1 h+):** usa **Whisper ONNX** vía `@huggingface/transformers` acelerado por **WebGPU** (con modo compatible en CPU/WASM) procesando por bloques para non rebentar a memoria e poder cancelar cando queiras.
- **Identificación de varias voces (diarización):** extrae huellas de voz con **WavLM** e agrupa quen fala en cada momento. Por cada voz detectada podes **escoitar un anaco real do audio**, ler o que dixo e poñerlle o seu nome real (actualízase todo ao instante).
- **Dous modos de uso (`LERDO` e `PRO`):**
  - **🐣 LERDO (por defecto):** soltas o arquivo, decides se queres separar voces e/ou resumo e dálle ao botón. Cero complicacións.
  - **🎛️ PRO:** panel completo para elixir idioma do audio, tamaño do modelo Whisper (`Tiny`, `Base`, `Small`, `Large v3 Turbo`), reagrupado instantáneo do número de voces, vista SRT exacta e motor de resumo.
- **Dous idiomas de interface:** **Galego** (por defecto) e **Español**.
- **Exportación unificada baseada en SRT:**
  - Copiar ao portapapeis
  - Descargar `.srt`
  - Descargar `.txt` (exactamente o mesmo contido coas marcas de tempo SRT)
- **Resumo opcional en texto plano (sen marcas de tempo):**
  - **Extractivo instantáneo (0 MB):** saca as ideas clave usando as frases reais da transcrición (sen inventar nada, funciona en galego e vai coma un tiro incluso no móbil).
  - Tamén podes **copiar o texto limpo sen horas** cun clic para pegalo na túa IA favorita (Gemini, ChatGPT, Claude…), ou descargar o resumo á parte como `*_resumo.txt`.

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
