import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fetchGermanTtsBuffer } from './api/tts.js'

function localTtsMiddleware() {
  return {
    name: 'local-german-tts',
    configureServer(server: { middlewares: { use: (path: string, fn: (req: any, res: any) => void) => void } }) {
      server.middlewares.use('/api/tts', async (req, res) => {
        try {
          const url = new URL(req.url || '', 'http://localhost');
          const text = (url.searchParams.get('text') || '').trim().slice(0, 600);
          if (!text) {
            res.statusCode = 400;
            res.end('Missing text');
            return;
          }
          const buf = await fetchGermanTtsBuffer(text);
          res.setHeader('Content-Type', 'audio/mpeg');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.statusCode = 200;
          res.end(buf);
        } catch {
          res.statusCode = 502;
          res.end('TTS error');
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localTtsMiddleware()],
})
