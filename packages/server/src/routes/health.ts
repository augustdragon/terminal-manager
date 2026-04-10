import { Router } from 'express';
import fs from 'fs/promises';
import type { ConfigStore } from '../services/config-store.js';

export const healthRouter = Router();

healthRouter.get('/', async (req, res) => {
  const configStore = req.app.locals.configStore as ConfigStore;
  const config = configStore.getConfig();
  const wtPath = config.settings.wtSettingsPath;

  try {
    await fs.access(wtPath);
    res.json({
      status: 'ok',
      wtSettingsPath: wtPath,
      wtSettingsAccessible: true,
      port: config.settings.serverPort,
      backupBeforeSync: config.settings.backupBeforeSync,
    });
  } catch {
    res.status(503).json({
      status: 'degraded',
      wtSettingsPath: wtPath,
      wtSettingsAccessible: false,
      port: config.settings.serverPort,
      backupBeforeSync: config.settings.backupBeforeSync,
    });
  }
});
