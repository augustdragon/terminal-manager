import { Router } from 'express';
import type { ConfigStore } from '../services/config-store.js';

export const settingsRouter = Router();

settingsRouter.get('/', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const config = configStore.getConfig();
    res.json(config.settings);
  } catch (err) {
    next(err);
  }
});
