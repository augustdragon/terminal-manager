import { Router } from 'express';
import type { SyncService } from '../services/sync.js';

export const syncRouter = Router();

syncRouter.post('/', async (req, res, next) => {
  try {
    const syncService = req.app.locals.syncService as SyncService;
    const result = await syncService.syncAll();
    res.json(result);
  } catch (err) {
    next(err);
  }
});
