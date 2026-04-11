import fs from 'fs/promises';
import path from 'path';
import type { Logger } from 'pino';
import {
  type AppConfig,
  type TMProfile,
  type SessionGroup,
  AppConfigSchema,
  CONFIG_VERSION,
  WT_SETTINGS_PATHS,
} from '@terminal-manager/shared';

const DATA_DIR = path.resolve('data');
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');

export { CONFIG_PATH };

export class ConfigStore {
  private config: AppConfig | null = null;

  constructor(private logger: Logger) {}

  async initialize(): Promise<void> {
    await fs.mkdir(DATA_DIR, { recursive: true });

    let raw: string;
    try {
      raw = await fs.readFile(CONFIG_PATH, 'utf-8');
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        // No config file — create a fresh one
        await this.createFreshConfig();
        return;
      }
      throw new Error(`Cannot read config file: ${err.message}`);
    }

    // Parse JSON
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      await this.backupCorrupt('invalid JSON');
      throw new Error(`Config file is corrupt (invalid JSON). A backup was saved to ${CONFIG_PATH}.corrupt — fix or delete ${CONFIG_PATH} and restart.`);
    }

    // Validate against schema
    const result = AppConfigSchema.safeParse(parsed);
    if (!result.success) {
      await this.backupCorrupt('schema validation failed');
      throw new Error(`Config file failed validation. A backup was saved to ${CONFIG_PATH}.corrupt — fix or delete ${CONFIG_PATH} and restart.`);
    }

    this.config = result.data;
    this.logger.info('Loaded existing config');
  }

  private async createFreshConfig(): Promise<void> {
    const wtPath = await this.detectWTSettingsPath();
    this.config = {
      version: CONFIG_VERSION,
      profiles: [],
      groups: [],
      settings: {
        wtSettingsPath: wtPath,
        syncEnabled: false,
        backupBeforeSync: true,
        serverPort: 3099,
      },
    };
    await this.save();
    this.logger.info({ wtPath }, 'Created new config');
  }

  private async backupCorrupt(reason: string): Promise<void> {
    const corruptPath = CONFIG_PATH + '.corrupt';
    try {
      await fs.copyFile(CONFIG_PATH, corruptPath);
      this.logger.warn({ corruptPath, reason }, 'Config file is corrupt — backed up and creating fresh config');
    } catch (err: any) {
      this.logger.error({ err, reason }, 'Failed to backup corrupt config file');
    }
  }

  private async detectWTSettingsPath(): Promise<string> {
    for (const [name, p] of Object.entries(WT_SETTINGS_PATHS)) {
      try {
        await fs.access(p);
        this.logger.info({ path: p, source: name }, 'Found WT settings');
        return p;
      } catch {
        // Try next path
      }
    }
    this.logger.warn('Could not auto-detect WT settings path, using Store default');
    return WT_SETTINGS_PATHS.store;
  }

  getConfig(): AppConfig {
    if (!this.config) throw new Error('Config not initialized');
    return this.config;
  }

  getProfiles(): TMProfile[] {
    return this.getConfig().profiles;
  }

  getProfile(id: string): TMProfile | undefined {
    return this.getConfig().profiles.find((p) => p.id === id);
  }

  addProfile(profile: TMProfile): void {
    this.getConfig().profiles.push(profile);
  }

  updateProfile(id: string, updates: Record<string, unknown>): TMProfile | undefined {
    const profiles = this.getConfig().profiles;
    const idx = profiles.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;

    const existing = profiles[idx];
    const merged: Record<string, unknown> = { ...existing };

    // Apply updates: null means "clear the field", undefined/missing means "keep existing"
    for (const [key, value] of Object.entries(updates)) {
      if (value === null) {
        delete merged[key];
      } else {
        merged[key] = value;
      }
    }

    merged.updatedAt = new Date().toISOString();
    profiles[idx] = merged as TMProfile;
    return profiles[idx];
  }

  deleteProfile(id: string): boolean {
    const config = this.getConfig();
    const before = config.profiles.length;
    config.profiles = config.profiles.filter((p) => p.id !== id);
    return config.profiles.length < before;
  }

  getGroups(): SessionGroup[] {
    return this.getConfig().groups;
  }

  getGroup(id: string): SessionGroup | undefined {
    return this.getConfig().groups.find((g) => g.id === id);
  }

  addGroup(group: SessionGroup): void {
    this.getConfig().groups.push(group);
  }

  updateGroup(id: string, updates: Record<string, unknown>): SessionGroup | undefined {
    const groups = this.getConfig().groups;
    const idx = groups.findIndex((g) => g.id === id);
    if (idx === -1) return undefined;

    const existing = groups[idx];
    const merged: Record<string, unknown> = { ...existing };

    for (const [key, value] of Object.entries(updates)) {
      if (value === null) {
        delete merged[key];
      } else {
        merged[key] = value;
      }
    }

    merged.updatedAt = new Date().toISOString();
    groups[idx] = merged as SessionGroup;
    return groups[idx];
  }

  deleteGroup(id: string): boolean {
    const config = this.getConfig();
    const before = config.groups.length;
    config.groups = config.groups.filter((g) => g.id !== id);
    return config.groups.length < before;
  }

  async save(): Promise<void> {
    if (!this.config) throw new Error('Config not initialized');
    const tmpPath = CONFIG_PATH + '.tmp';
    await fs.writeFile(tmpPath, JSON.stringify(this.config, null, 2), 'utf-8');
    await fs.rename(tmpPath, CONFIG_PATH);
    this.logger.debug('Config saved');
  }
}
