import type {
  TMProfile,
  CreateProfile,
  UpdateProfile,
  SessionGroup,
  CreateGroup,
  UpdateGroup,
  WTProfile,
  WTColorScheme,
  AppSettings,
} from '@terminal-manager/shared';

const BASE_URL = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

interface ReorderResponse { reordered: number }
interface ImportWTResponse { imported: TMProfile[] }
interface LaunchResponse { launched: boolean; command: string; synced?: boolean; warnings?: string[] }
interface PreviewResponse { command: string }
interface SyncAllResponse { synced: number; errors: string[] }
interface SyncStatusResponse {
  totalProfiles: number;
  syncedProfiles: number;
  inSync: number;
  drifted: number;
  notInWT: number;
  details: { profileName: string; status: string; driftedFields?: string[] }[];
}
interface ExportResponse { profiles: TMProfile[]; groups: SessionGroup[]; settings: AppSettings }
interface ImportConfigResponse { importedProfiles: number; importedGroups: number }
interface HealthResponse {
  status: string;
  wtSettingsPath: string;
  wtSettingsAccessible: boolean;
  port: number;
  backupBeforeSync: boolean;
  configPath: string;
}
interface ShellEntry { id: string; label: string; commandline: string }

export const api = {
  // Profiles
  getProfiles: () => request<TMProfile[]>('/profiles'),
  getProfile: (id: string) => request<TMProfile>(`/profiles/${id}`),
  createProfile: (data: CreateProfile) => request<TMProfile & { warning?: string }>('/profiles', { method: 'POST', body: JSON.stringify(data) }),
  updateProfile: (id: string, data: UpdateProfile) => request<TMProfile & { warning?: string }>(`/profiles/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProfile: (id: string) => request<void>(`/profiles/${id}`, { method: 'DELETE' }),
  cloneProfile: (id: string) => request<TMProfile>(`/profiles/${id}/clone`, { method: 'POST' }),
  reorderProfiles: (ids: string[]) => request<ReorderResponse>('/profiles/reorder', { method: 'PUT', body: JSON.stringify({ ids }) }),

  // Groups
  getGroups: () => request<SessionGroup[]>('/groups'),
  getGroup: (id: string) => request<SessionGroup>(`/groups/${id}`),
  createGroup: (data: CreateGroup) => request<SessionGroup>('/groups', { method: 'POST', body: JSON.stringify(data) }),
  updateGroup: (id: string, data: UpdateGroup) => request<SessionGroup>(`/groups/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteGroup: (id: string) => request<void>(`/groups/${id}`, { method: 'DELETE' }),
  cloneGroup: (id: string) => request<SessionGroup>(`/groups/${id}/clone`, { method: 'POST' }),
  reorderGroups: (ids: string[]) => request<ReorderResponse>('/groups/reorder', { method: 'PUT', body: JSON.stringify({ ids }) }),

  // Import
  getWTProfiles: () => request<(WTProfile & { alreadyImported: boolean })[]>('/import/wt-profiles'),
  importWTProfiles: (guids: string[]) => request<ImportWTResponse>('/import/wt-profiles', { method: 'POST', body: JSON.stringify({ guids }) }),

  // Schemes
  getSchemes: () => request<WTColorScheme[]>('/schemes'),

  // Launch
  launchProfile: (id: string) => request<LaunchResponse>(`/launch/profile/${id}`, { method: 'POST' }),
  launchGroup: (id: string) => request<LaunchResponse>(`/launch/group/${id}`, { method: 'POST' }),
  previewGroupCommand: (id: string) => request<PreviewResponse>(`/launch/group/${id}/preview`),

  // Shells
  getShells: () => request<ShellEntry[]>('/shells'),

  // Sync
  syncAll: () => request<SyncAllResponse>('/sync', { method: 'POST' }),
  getSyncStatus: () => request<SyncStatusResponse>('/sync/status'),

  // Settings
  getSettings: () => request<AppSettings>('/settings'),
  exportConfig: () => request<ExportResponse>('/settings/export'),
  importConfig: (data: { profiles?: TMProfile[]; groups?: SessionGroup[] }) => request<ImportConfigResponse>('/settings/import', { method: 'POST', body: JSON.stringify(data) }),

  // Browse (native Windows dialogs)
  browseDirectory: (initialDirectory?: string) => request<{ path: string | null }>('/browse/directory', { method: 'POST', body: JSON.stringify({ initialDirectory }) }),
  browseFile: (options?: { initialDirectory?: string; filter?: string; title?: string }) => request<{ path: string | null }>('/browse/file', { method: 'POST', body: JSON.stringify(options || {}) }),

  // Health
  health: () => request<HealthResponse>('/health'),
};
