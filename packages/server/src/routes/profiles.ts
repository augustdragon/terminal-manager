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

profilesRouter.put('/reorder', async (req, res, next) => {
  try {
    const { ids } = req.body as { ids: string[] };
    if (!Array.isArray(ids)) {
      res.status(400).json({ error: 'ids must be an array of strings' });
      return;
    }

    const configStore = req.app.locals.configStore as ConfigStore;
    const profiles = configStore.getProfiles();
    const submittedSet = new Set(ids);
    const now = new Date().toISOString();

    // Assign sort order to submitted IDs first, then append unsubmitted items
    let order = 0;
    for (const id of ids) {
      const profile = profiles.find((p) => p.id === id);
      if (profile) {
        (profile as any).sortOrder = order++;
        profile.updatedAt = now;
      }
    }
    // Items not in the submitted list (e.g., hidden by search filter) keep stable order after
    const remaining = profiles
      .filter((p) => !submittedSet.has(p.id))
      .sort((a, b) => (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity));
    for (const profile of remaining) {
      (profile as any).sortOrder = order++;
      profile.updatedAt = now;
    }

    await configStore.save();
    res.json({ reordered: ids.length });
  } catch (err) {
    next(err);
  }
});

profilesRouter.post('/:id/clone', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const source = configStore.getProfile(req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    const now = new Date().toISOString();
    const cloned = {
      ...source,
      id: nanoid(),
      name: `${source.name} (Copy)`,
      wtGuid: undefined,
      importedFrom: undefined,
      createdAt: now,
      updatedAt: now,
    };

    // Remove undefined keys so they don't persist in JSON
    delete (cloned as any).wtGuid;
    delete (cloned as any).importedFrom;

    configStore.addProfile(cloned);
    await configStore.save();
    res.status(201).json(cloned);
  } catch (err) {
    next(err);
  }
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
    const syncService = req.app.locals.syncService as SyncService;
    const now = new Date().toISOString();
    let profile = { ...result.data, id: nanoid(), createdAt: now, updatedAt: now };
    configStore.addProfile(profile);
    await configStore.save();

    // Sync to WT settings.json eagerly so the profile is loaded
    // by the time the user clicks Launch (avoids first-launch race)
    profile = await syncService.syncProfile(profile);

    // Warn if a profile with the same name already exists
    const duplicates = configStore.getProfiles().filter(
      (p) => p.id !== profile.id && p.name.toLowerCase() === profile.name.toLowerCase()
    );
    const warning = duplicates.length > 0
      ? `A profile named "${duplicates[0].name}" already exists`
      : undefined;

    res.status(201).json({ ...profile, ...(warning && { warning }) });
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

    // Re-sync to WT settings.json so changes are loaded before next launch
    const syncService = req.app.locals.syncService as SyncService;
    await syncService.syncProfile(updated);

    // Warn if a profile with the same name already exists
    const duplicates = configStore.getProfiles().filter(
      (p) => p.id !== updated.id && p.name.toLowerCase() === updated.name.toLowerCase()
    );
    const warning = duplicates.length > 0
      ? `A profile named "${duplicates[0].name}" already exists`
      : undefined;

    res.json({ ...updated, ...(warning && { warning }) });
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
