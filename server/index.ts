import express from 'express';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import { fileURLToPath } from 'url';
import { app } from './app';
import { closeDb, connectDb } from './core/db';
import { env } from './core/env';
import { eventBus } from './core/events';
import { verifyAccessToken } from './core/middleware/auth';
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

  const httpServer = http.createServer(app);
  const io = new SocketIOServer(httpServer, {
    cors: { origin: true, credentials: true },
    path: '/socket.io',
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next();
    try {
      const payload = verifyAccessToken(token);
      socket.data.userId = payload.userId;
      void socket.join(`user:${payload.userId}`);
    } catch {
      // allow unauthenticated socket without joining user room
    }
    next();
  });

  eventBus.onNotificationPush((payload) => {
    io.to(`user:${payload.userId}`).emit('notification:new', payload);
  });

  eventBus.onMessage((payload) => {
    for (const uid of payload.recipientUserIds) {
      io.to(`user:${uid}`).emit('message:new', payload);
    }
  });

  httpServer.listen(env.PORT, '0.0.0.0', () => {
    console.log(`JobzNext Modular Monolith listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async (signal: string) => {
    console.info(`[Server] Received ${signal}, draining connections...`);
    io.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await closeDb();
    process.exit(0);
  };

  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
}

if (!env.IS_VERCEL) {
  void startServer();
}

export { app };
