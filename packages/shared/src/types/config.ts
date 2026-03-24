import { z } from 'zod';
import { TMProfileSchema } from './profile.js';
import { SessionGroupSchema } from './group.js';
import { CONFIG_VERSION, DEFAULT_PORT } from '../constants.js';

/** App settings */
export const AppSettingsSchema = z.object({
  wtSettingsPath: z.string(),
  syncEnabled: z.boolean().default(false),
  backupBeforeSync: z.boolean().default(true),
  serverPort: z.number().default(DEFAULT_PORT),
});

export type AppSettings = z.infer<typeof AppSettingsSchema>;

/** Root config file structure */
export const AppConfigSchema = z.object({
  version: z.number().default(CONFIG_VERSION),
  profiles: z.array(TMProfileSchema).default([]),
  groups: z.array(SessionGroupSchema).default([]),
  settings: AppSettingsSchema,
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
