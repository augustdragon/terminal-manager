import fs from 'fs/promises';
import type { Logger } from 'pino';
import type { WTSettings, WTProfile, WTColorScheme } from '@terminal-manager/shared';
import type { ConfigStore } from './config-store.js';

export class WTSettingsService {
  constructor(
    private configStore: ConfigStore,
    private logger: Logger
  ) {}

  async readSettings(): Promise<WTSettings> {
    const wtPath = this.configStore.getConfig().settings.wtSettingsPath;
    const raw = await fs.readFile(wtPath, 'utf-8');
    return JSON.parse(raw) as WTSettings;
  }

  async getProfiles(): Promise<WTProfile[]> {
    const settings = await this.readSettings();
    return settings.profiles.list;
  }

  async getSchemes(): Promise<WTColorScheme[]> {
    const settings = await this.readSettings();
    return settings.schemes || [];
  }
}
