import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';
import { config } from './config.js';
import { closeDatabase, initDatabase } from './db.js';
import { socketAuthMiddleware } from './middleware/auth.js';
import authRoutes from './routes/auth.js';
import chatRoutes from './routes/chats.js';
import correctionRoutes from './routes/corrections.js';
import providerRoutes from './routes/providers.js';
import sessionRoutes from './routes/sessions.js';
import systemRoutes from './routes/system.js';
import { logger } from './services/logger.js';
import { sessionManager } from './services/sessionManager.js';

initDatabase();

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'ws:', 'wss:'],
        upgradeInsecureRequests: null,
      },
    },
    hsts: false,
    crossOriginOpenerPolicy: false,
    originAgentCluster: false,
    crossOriginEmbedderPolicy: false,
  })
);

const corsOrigin =
  config.corsOrigin === '*'
    ? true
    : config.corsOrigin.split(',').map((o) => o.trim());

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '2mb' }));

// Mount REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/providers', providerRoutes);
app.use('/api', systemRoutes);
app.use('/api', correctionRoutes);

// 404 handler for unknown /api routes
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

// Serve built React frontend in production/local
const clientDistDir = path.join(config.rootDir, 'client', 'dist');
if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.status(200).send(
      'LintasJB Group Multi-WA API sedang berjalan. Jalankan "npm run build" untuk membangun UI frontend.'
    );
  });
}

// Express error fallback
app.use((err, req, res, next) => {
  logger.error('HTTP', `Unhandled error ${req.method} ${req.originalUrl}: ${err.message}`);
  if (res.headersSent) return next(err);
  return res.status(500).json({ error: 'Terjadi kesalahan internal server.' });
});

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: corsOrigin,
    credentials: true,
  },
});

io.use(socketAuthMiddleware);
io.on('connection', (socket) => {
  logger.debug('WS', `Dashboard terhubung (${socket.user?.username || 'admin'})`);
});

logger.attachSocketIO(io);
sessionManager.attachSocketIO(io);

server.listen(config.port, () => {
  logger.info(
    'SERVER',
    `${config.brandName} Multi-WA & AI CS Hub berjalan di http://0.0.0.0:${config.port}`
  );
  if (process.env.SKIP_WA_AUTOSTART === '1') {
    logger.info('WA', 'SKIP_WA_AUTOSTART=1 aktif — sesi WhatsApp tidak dinyalakan otomatis (mode preview lokal).');
  } else {
    sessionManager.bootAllAutoStartSessions().catch((err) => {
      logger.error('WA', `Gagal boot sesi auto-start: ${err.message}`);
    });
  }
});

// 24/7 stability: capture unhandled rejections & uncaught exceptions without crashing unnecessarily
process.on('unhandledRejection', (reason) => {
  logger.error('PROCESS', `Unhandled Rejection: ${reason?.stack || reason}`);
});

process.on('uncaughtException', (err) => {
  logger.error('PROCESS', `Uncaught Exception: ${err?.stack || err}`);
});

let shuttingDown = false;
async function gracefulShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info('SERVER', `Menerima sinyal ${signal}. Menutup server dengan aman...`);

  await sessionManager.shutdownAll();
  io.close();
  server.close(() => {
    closeDatabase();
    logger.info('SERVER', 'Server berhenti dengan bersih.');
    process.exit(0);
  });

  setTimeout(() => {
    closeDatabase();
    process.exit(0);
  }, 5000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
