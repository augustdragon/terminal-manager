import { describe, it, expect } from 'vitest';
import { AppConfigSchema } from '@terminal-manager/shared';

describe('AppConfigSchema', () => {
  it('validates a minimal valid config', () => {
    const result = AppConfigSchema.safeParse({
      settings: { wtSettingsPath: 'C:\\test\\settings.json' },
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.profiles).toEqual([]);
      expect(result.data.groups).toEqual([]);
      expect(result.data.settings.syncEnabled).toBe(false);
      expect(result.data.settings.backupBeforeSync).toBe(true);
    }
  });

  it('rejects config missing required settings', () => {
    const result = AppConfigSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('rejects config with invalid profile data', () => {
    const result = AppConfigSchema.safeParse({
      settings: { wtSettingsPath: 'C:\\test' },
      profiles: [{ name: '' }], // missing id, createdAt, updatedAt; empty name
    });
    expect(result.success).toBe(false);
  });

  it('accepts config with valid profile', () => {
    const result = AppConfigSchema.safeParse({
      settings: { wtSettingsPath: 'C:\\test' },
      profiles: [{
        id: 'abc',
        name: 'Test',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      }],
    });
    expect(result.success).toBe(true);
  });
});
