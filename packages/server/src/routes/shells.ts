import { Router } from 'express';
import type { Logger } from 'pino';
import type { WTSettingsService } from '../services/wt-settings.js';
import type { ConfigStore } from '../services/config-store.js';

interface ShellEntry {
  id: string;
  label: string;
  commandline: string;
}

const COMMON_SHELLS: ShellEntry[] = [
  { id: 'pwsh', label: 'PowerShell 7', commandline: 'pwsh.exe' },
  { id: 'powershell', label: 'Windows PowerShell', commandline: '%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe' },
  { id: 'cmd', label: 'Command Prompt', commandline: '%SystemRoot%\\System32\\cmd.exe' },
  { id: 'gitbash', label: 'Git Bash', commandline: '%ProgramFiles%\\Git\\bin\\bash.exe' },
  { id: 'wsl', label: 'WSL (Default)', commandline: 'wsl.exe' },
];

/**
 * Normalize a commandline string for deduplication comparison.
 * Lowercases, trims, and strips surrounding quotes.
 */
function normalizeCommandline(cmd: string): string {
  let normalized = cmd.trim().toLowerCase();
  if ((normalized.startsWith('"') && normalized.endsWith('"')) ||
      (normalized.startsWith("'") && normalized.endsWith("'"))) {
    normalized = normalized.slice(1, -1);
  }
  return normalized;
}

export const shellsRouter = Router();

shellsRouter.get('/', async (req, res, next) => {
  try {
    const wtSettings = req.app.locals.wtSettings as WTSettingsService;
    const logger = req.app.locals.logger as Logger;

    const shells: ShellEntry[] = [];
    const seen = new Set<string>();

    // Pull shells from WT profiles first (they take priority)
    // Exclude profiles that were created/synced by Terminal Manager
    try {
      const configStore = req.app.locals.configStore as ConfigStore;
      const tmGuids = new Set(
        configStore.getProfiles()
          .map((p) => p.wtGuid)
          .filter(Boolean)
      );

      const profiles = await wtSettings.getProfiles();
      for (const profile of profiles) {
        if (profile.commandline && !tmGuids.has(profile.guid)) {
          const key = normalizeCommandline(profile.commandline);
          if (!seen.has(key)) {
            seen.add(key);
            shells.push({
              id: profile.guid ?? profile.name ?? key,
              label: profile.name ?? profile.commandline,
              commandline: profile.commandline,
            });
          }
        }
      }
    } catch (err) {
      logger.warn({ err }, 'Could not read WT profiles for shell detection; falling back to defaults');
    }

    // Merge in common shells that weren't already found
    for (const common of COMMON_SHELLS) {
      const key = normalizeCommandline(common.commandline);
      if (!seen.has(key)) {
        seen.add(key);
        shells.push(common);
      }
    }

    res.json(shells);
  } catch (err) {
    next(err);
  }
});
