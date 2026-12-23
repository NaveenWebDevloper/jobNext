import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { app } from './app';
import { connectDb } from './core/db';
import { env } from './core/env';
import { seedIfEmpty } from './core/seed';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  try {
    await connectDb();
    await seedIfEmpty();
    console.log('[MongoDB] Connected and ready.');
  } catch (err) {
    console.warn('[MongoDB] Could not connect at startup:', err instanceof Error ? err.message : err);
  }

  if (env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '..', 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`JobzNext Modular Monolith listening on http://localhost:${env.PORT}`);
  });
}

if (!env.IS_VERCEL) {
  void startServer();
}

export { app };

