import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
} from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const ORT_FILES = [
  'ort-wasm-simd-threaded.jsep.mjs',
  'ort-wasm-simd-threaded.jsep.wasm',
];

/**
 * Serves & copies unbundled ONNX Runtime Web pthread/WASM files under /ort/
 * so multi-threaded WASM pthreads execute their top-level bootstrap cleanly
 * instead of deadlocking inside the bundled worker.
 */
function ortWasmPlugin(): Plugin {
  const ortSrcDir = resolve(
    process.cwd(),
    'node_modules/@huggingface/transformers/dist'
  );

  return {
    name: 'queconadixo-ort-wasm',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url ?? '').split('?')[0];
        for (const file of ORT_FILES) {
          if (cleanUrl.endsWith(`/ort/${file}`)) {
            const fullPath = resolve(ortSrcDir, file);
            if (existsSync(fullPath)) {
              res.setHeader(
                'Content-Type',
                file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript'
              );
              res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
              res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
              res.end(readFileSync(fullPath));
              return;
            }
          }
        }
        next();
      });
    },
    closeBundle() {
      const outDir = resolve(process.cwd(), 'dist/ort');
      mkdirSync(outDir, { recursive: true });
      for (const file of ORT_FILES) {
        const src = resolve(ortSrcDir, file);
        if (existsSync(src)) {
          copyFileSync(src, resolve(outDir, file));
        }
      }
      // Remove duplicate bundled ort-wasm binary in dist/assets so GitHub Pages deploys fast
      const assetsDir = resolve(process.cwd(), 'dist/assets');
      if (existsSync(assetsDir)) {
        for (const entry of readdirSync(assetsDir)) {
          if (entry.startsWith('ort-wasm-') && entry.endsWith('.wasm')) {
            unlinkSync(resolve(assetsDir, entry));
          }
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), ortWasmPlugin()],
  // Relative base so the app works on any GitHub Pages subpath (e.g. /QueConaDixo/)
  base: './',
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
    },
  },
  preview: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'credentialless',
    },
  },
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util'],
  },
  worker: {
    format: 'es',
  },
  build: {
    target: 'esnext',
  },
});
