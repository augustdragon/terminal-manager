import { Router } from 'express';
import type { SyncService } from '../services/sync.js';
import type { ConfigStore } from '../services/config-store.js';
import type { WTSettingsService } from '../services/wt-settings.js';
import type { TMProfile, WTProfile } from '@terminal-manager/shared';
import { buildCommandlineWithStartup } from '../services/sync.js';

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

/** Fields compared when detecting drift between TM and WT profiles */
const DRIFT_FIELDS = ['name', 'commandline', 'colorScheme', 'tabColor', 'startingDirectory'] as const;

interface SyncStatusDetail {
  profileName: string;
  status: 'in_sync' | 'drifted' | 'not_in_wt';
  driftedFields?: string[];
}

interface SyncStatusResponse {
  totalProfiles: number;
  syncedProfiles: number;
  inSync: number;
  drifted: number;
  notInWT: number;
  details: SyncStatusDetail[];
}

syncRouter.get('/status', async (req, res, next) => {
  try {
    const configStore = req.app.locals.configStore as ConfigStore;
    const wtSettings = req.app.locals.wtSettings as WTSettingsService;

    const allProfiles = configStore.getProfiles();
    const syncedProfiles = allProfiles.filter((p) => p.wtGuid);

    let wtProfiles: WTProfile[];
    try {
      wtProfiles = await wtSettings.getProfiles();
    } catch {
      res.status(503).json({ error: 'Could not read Windows Terminal settings.json' });
      return;
    }

    const wtByGuid = new Map(wtProfiles.map((p) => [p.guid, p]));

    let inSync = 0;
    let drifted = 0;
    let notInWT = 0;
    const details: SyncStatusDetail[] = [];

    for (const tm of syncedProfiles) {
      const wt = wtByGuid.get(tm.wtGuid!);

      if (!wt) {
        notInWT++;
        details.push({ profileName: tm.name, status: 'not_in_wt' });
        continue;
      }

      const driftedFields: string[] = [];
      for (const field of DRIFT_FIELDS) {
        let tmVal = (tm as Record<string, unknown>)[field] ?? undefined;
        // For commandline, compute the effective value the sync would write
        if (field === 'commandline' && tm.startupCommand) {
          tmVal = buildCommandlineWithStartup(tm.commandline, tm.startupCommand);
        }
        const wtVal = (wt as Record<string, unknown>)[field] ?? undefined;
        if (tmVal !== wtVal) {
          driftedFields.push(field);
        }
      }

      if (driftedFields.length > 0) {
        drifted++;
        details.push({ profileName: tm.name, status: 'drifted', driftedFields });
      } else {
        inSync++;
        details.push({ profileName: tm.name, status: 'in_sync' });
      }
    }

    const result: SyncStatusResponse = {
      totalProfiles: allProfiles.length,
      syncedProfiles: syncedProfiles.length,
      inSync,
      drifted,
      notInWT,
      details,
    };

    res.json(result);
  } catch (err) {
    next(err);
  }
});
