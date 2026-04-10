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

export const api = {
  // Profiles
  getProfiles: () => request<any[]>('/profiles'),
  getProfile: (id: string) => request<any>(`/profiles/${id}`),
  createProfile: (data: any) => request<any>('/profiles', { method: 'POST', body: JSON.stringify(data) }),
  updateProfile: (id: string, data: any) => request<any>(`/profiles/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProfile: (id: string) => request<void>(`/profiles/${id}`, { method: 'DELETE' }),
  cloneProfile: (id: string) => request<any>(`/profiles/${id}/clone`, { method: 'POST' }),
  reorderProfiles: (ids: string[]) => request<any>('/profiles/reorder', { method: 'PUT', body: JSON.stringify({ ids }) }),

  // Groups
  getGroups: () => request<any[]>('/groups'),
  getGroup: (id: string) => request<any>(`/groups/${id}`),
  createGroup: (data: any) => request<any>('/groups', { method: 'POST', body: JSON.stringify(data) }),
  updateGroup: (id: string, data: any) => request<any>(`/groups/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteGroup: (id: string) => request<void>(`/groups/${id}`, { method: 'DELETE' }),
  cloneGroup: (id: string) => request<any>(`/groups/${id}/clone`, { method: 'POST' }),
  reorderGroups: (ids: string[]) => request<any>('/groups/reorder', { method: 'PUT', body: JSON.stringify({ ids }) }),

  // Import
  getWTProfiles: () => request<any[]>('/import/wt-profiles'),
  importWTProfiles: (guids: string[]) => request<any>('/import/wt-profiles', { method: 'POST', body: JSON.stringify({ guids }) }),

  // Schemes
  getSchemes: () => request<any[]>('/schemes'),

  // Launch
  launchProfile: (id: string) => request<any>(`/launch/profile/${id}`, { method: 'POST' }),
  launchGroup: (id: string) => request<any>(`/launch/group/${id}`, { method: 'POST' }),
  previewGroupCommand: (id: string) => request<any>(`/launch/group/${id}/preview`),

  // Shells
  getShells: () => request<any[]>('/shells'),

  // Sync
  syncAll: () => request<any>('/sync', { method: 'POST' }),
  getSyncStatus: () => request<any>('/sync/status'),

  // Settings
  getSettings: () => request<any>('/settings'),
  exportConfig: () => request<any>('/settings/export'),
  importConfig: (data: any) => request<any>('/settings/import', { method: 'POST', body: JSON.stringify(data) }),
  getStartupStatus: () => request<{ enabled: boolean }>('/settings/startup'),
  setStartup: (enabled: boolean) => request<{ enabled: boolean }>('/settings/startup', { method: 'POST', body: JSON.stringify({ enabled }) }),

  // Browse (native Windows dialogs)
  browseDirectory: (initialDirectory?: string) => request<{ path: string | null }>('/browse/directory', { method: 'POST', body: JSON.stringify({ initialDirectory }) }),
  browseFile: (options?: { initialDirectory?: string; filter?: string; title?: string }) => request<{ path: string | null }>('/browse/file', { method: 'POST', body: JSON.stringify(options || {}) }),

  // Health
  health: () => request<any>('/health'),
};
