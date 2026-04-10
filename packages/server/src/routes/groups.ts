import { Router } from 'express';
import { nanoid } from 'nanoid';
import { CreateGroupSchema, UpdateGroupSchema } from '@terminal-manager/shared';
import type { ConfigStore } from '../services/config-store.js';
import type { Logger } from 'pino';

export const groupsRouter = Router();

groupsRouter.get('/', (req, res) => {
  const configStore = req.app.locals.configStore as ConfigStore;
  res.json(configStore.getGroups());
});

groupsRouter.put('/reorder', async (req, res, next) => {
  try {
    const { ids } = req.body as { ids: string[] };
    if (!Array.isArray(ids)) {
      res.status(400).json({ error: 'ids must be an array of strings' });
      return;
    }

    const configStore = req.app.locals.configStore as ConfigStore;
    const groups = configStore.getGroups();
    const submittedSet = new Set(ids);
    const now = new Date().toISOString();

    let order = 0;
    for (const id of ids) {
      const group = groups.find((g) => g.id === id);
      if (group) {
        (group as any).sortOrder = order++;
        group.updatedAt = now;
      }
    }
    const remaining = groups
      .filter((g) => !submittedSet.has(g.id))
      .sort((a, b) => (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity));
    for (const group of remaining) {
      (group as any).sortOrder = order++;
      group.updatedAt = now;
    }

    await configStore.save();
    res.json({ reordered: ids.length });
  } catch (err) {
    next(err);
  }
});

groupsRouter.post('/:id/clone', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const source = configStore.getGroup(req.params.id);
    if (!source) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }

    const now = new Date().toISOString();
    const cloned = {
      ...source,
      id: nanoid(),
      name: `${source.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };

    configStore.addGroup(cloned);
    await configStore.save();
    res.status(201).json(cloned);
  } catch (err) {
    next(err);
  }
});

groupsRouter.get('/:id', (req, res) => {
  const configStore = req.app.locals.configStore as ConfigStore;
  const group = configStore.getGroup(req.params.id);
  if (!group) {
    res.status(404).json({ error: 'Group not found' });
    return;
  }
  res.json(group);
});

groupsRouter.post('/', async (req, res, next) => {
  try {
    const result = CreateGroupSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: 'Validation failed', details: result.error.issues });
      return;
    }

    const configStore = req.app.locals.configStore as ConfigStore;
    const now = new Date().toISOString();
    const group = { ...result.data, id: nanoid(), createdAt: now, updatedAt: now };
    configStore.addGroup(group);
    await configStore.save();
    res.status(201).json(group);
  } catch (err) {
    next(err);
  }
});

groupsRouter.put('/:id', async (req, res, next) => {
  try {
    const result = UpdateGroupSchema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ error: 'Validation failed', details: result.error.issues });
      return;
    }

    const configStore = req.app.locals.configStore as ConfigStore;
    const updated = configStore.updateGroup(req.params.id, result.data);
    if (!updated) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }
    await configStore.save();
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

groupsRouter.delete('/:id', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const logger = req.app.locals.logger as Logger;
    const deleted = configStore.deleteGroup(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Group not found' });
      return;
    }
    await configStore.save();
    logger.info({ id: req.params.id }, 'Group deleted');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
