import { Router } from 'express';
import { nanoid } from 'nanoid';
import { CreateProfileSchema, UpdateProfileSchema } from '@terminal-manager/shared';
import type { ConfigStore } from '../services/config-store.js';
import type { SyncService } from '../services/sync.js';
import type { Logger } from 'pino';

export const profilesRouter = Router();

profilesRouter.get('/', (req, res) => {
  const configStore = req.app.locals.configStore as ConfigStore;
  const tag = req.query.tag as string | undefined;
  let profiles = configStore.getProfiles();
  if (tag) {
    profiles = profiles.filter((p) => p.tags?.includes(tag));
  }
  res.json(profiles);
});

profilesRouter.get('/:id', (req, res) => {
  const configStore = req.app.locals.configStore as ConfigStore;
  const profile = configStore.getProfile(req.params.id);
  if (!profile) {
    res.status(404).json({ error: 'Profile not found' });
    return;
  }
  res.json(profile);
});

profilesRouter.post('/', async (req, res, next) => {
  try {
    const result = CreateProfileSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: 'Validation failed', details: result.error.issues });
      return;
    }

    const configStore = req.app.locals.configStore as ConfigStore;
    const now = new Date().toISOString();
    const profile = { ...result.data, id: nanoid(), createdAt: now, updatedAt: now };
    configStore.addProfile(profile);
    await configStore.save();
    res.status(201).json(profile);
  } catch (err) {
    next(err);
  }
});

profilesRouter.put('/:id', async (req, res, next) => {
  try {
    const result = UpdateProfileSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: 'Validation failed', details: result.error.issues });
      return;
    }

    const configStore = req.app.locals.configStore as ConfigStore;
    const updated = configStore.updateProfile(req.params.id, result.data);
    if (!updated) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    await configStore.save();

    // Re-sync to WT settings.json if this profile has been synced before
    if (updated.wtGuid) {
      const syncService = req.app.locals.syncService as SyncService;
      await syncService.syncProfile(updated);
    }

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

profilesRouter.delete('/:id', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const logger = req.app.locals.logger as Logger;
    const deleted = configStore.deleteProfile(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }
    await configStore.save();
    logger.info({ id: req.params.id }, 'Profile deleted');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
