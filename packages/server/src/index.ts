import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pino from 'pino';
import { existsSync } from 'fs';
import { resolve, dirname, isAbsolute } from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import { DEFAULT_PORT } from '@terminal-manager/shared';
import { errorHandler } from './middleware/error-handler.js';
import { createRateLimiter } from './middleware/rate-limit.js';
import { createOriginGuard } from './middleware/origin-guard.js';
import { healthRouter } from './routes/health.js';
import { importRouter } from './routes/import.js';
import { profilesRouter } from './routes/profiles.js';
import { groupsRouter } from './routes/groups.js';
import { schemesRouter } from './routes/schemes.js';
import { launchRouter } from './routes/launch.js';
import { shellsRouter } from './routes/shells.js';
import { syncRouter } from './routes/sync.js';
import { settingsRouter } from './routes/settings.js';
import { browseRouter } from './routes/browse.js';
import { ConfigStore } from './services/config-store.js';
import { WTSettingsService } from './services/wt-settings.js';
import { SyncService } from './services/sync.js';

export const logger = pino({
  transport: {
    target: 'pino-pretty',
    options: { colorize: true },
  },
});

const app = express();
const port = process.env.PORT ? parseInt(process.env.PORT) : DEFAULT_PORT;

// Initialize services
const configStore = new ConfigStore(logger);
await configStore.initialize();

const wtSettings = new WTSettingsService(configStore, logger);
const syncService = new SyncService(configStore, logger);

// Make services available to routes
app.locals.configStore = configStore;
app.locals.wtSettings = wtSettings;
app.locals.syncService = syncService;
app.locals.logger = logger;

// Detect production mode: client dist exists = serve static files
const __dirname = dirname(fileURLToPath(import.meta.url));
const clientDistPath = resolve(__dirname, '../../client/dist');
const isProduction = existsSync(resolve(clientDistPath, 'index.html'));
app.locals.isProduction = isProduction;

// Middleware
app.use(helmet({
  contentSecurityPolicy: isProduction ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:"],
      fontSrc: ["'self'"],
      connectSrc: ["'self'"],
    },
  } : false,
}));
if (!isProduction) {
  app.use(cors({ origin: ['http://localhost:5173', `http://localhost:${port}`] }));
}
app.use(express.json());
app.use(createOriginGuard(port, isProduction));
app.use(createRateLimiter());

// Routes
app.use('/api/health', healthRouter);
app.use('/api/import', importRouter);
app.use('/api/profiles', profilesRouter);
app.use('/api/groups', groupsRouter);
app.use('/api/schemes', schemesRouter);
app.use('/api/launch', launchRouter);
app.use('/api/shells', shellsRouter);
app.use('/api/sync', syncRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/browse', browseRouter);

// Serve local icon files for dashboard display
app.get('/api/icon', (req, res) => {
  const filePath = req.query.path as string;
  if (!filePath || !/\.(ico|png|jpg|jpeg|gif|svg|bmp)$/i.test(filePath)) {
    res.status(400).json({ error: 'Invalid icon path' });
    return;
  }
  if (!isAbsolute(filePath) || /(?:^|[\\/])\.\.(?:[\\/]|$)/.test(filePath)) {
    res.status(400).json({ error: 'Invalid icon path' });
    return;
  }
  res.sendFile(resolve(filePath), (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: 'Icon not found' });
  });
});

// Static file serving in production mode
if (isProduction) {
  app.use(express.static(clientDistPath));
  // SPA fallback: non-API GET requests serve index.html
  app.get('*', (_req, res) => {
    res.sendFile(resolve(clientDistPath, 'index.html'));
  });
  logger.info('Production mode: serving client from %s', clientDistPath);
}

// Error handler (must be last)
app.use(errorHandler);

const server = app.listen(port, '127.0.0.1', () => {
  logger.info({ port, host: '127.0.0.1' }, `Terminal Manager server running at http://127.0.0.1:${port}`);
  if (isProduction) {
    const url = `http://localhost:${port}`;
    execFile('cmd.exe', ['/c', 'start', '""', url], (err) => {
      if (err) logger.warn({ err }, 'Failed to open browser');
    });
    logger.info('Opening browser at %s', url);
  }
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    logger.error({ port }, `Port ${port} is already in use. Kill the other process or set PORT env var.`);
  } else {
    logger.error({ err }, 'Server failed to start');
  }
  process.exit(1);
});
