import { useState, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, rectSortingStrategy, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

type Toast = { message: string; type: 'success' | 'error'; id: number };

let toastId = 0;

function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function ProfileIcon({ icon, size = 'text-lg' }: { icon: string; size?: string }) {
  // Skip non-renderable icon formats: WT-internal URIs, glyph refs, bare filenames
  if (/^ms-appx:|^ms-resource:|^\\u[0-9a-fA-F]/.test(icon)) return null;
  if (/\.\w{1,5}$/.test(icon) && !/[/\\]/.test(icon)) return null;
  const isPath = /^[A-Za-z]:[/\\]/.test(icon) && /\.\w{1,5}$/.test(icon);
  if (isPath) {
    return <img src={`/api/icon?path=${encodeURIComponent(icon)}`} alt="" className={`shrink-0 ${size === 'text-lg' ? 'w-5 h-5' : 'w-4 h-4'} object-contain`} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />;
  }
  return <span className={`${size} shrink-0`}>{icon}</span>;
}

function SortableItem({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };
  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <div className="flex">
        <button {...listeners} className="px-1 cursor-grab active:cursor-grabbing text-surface-600 hover:text-surface-400 shrink-0 self-center">
          ⠿
        </button>
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const showToast = useCallback((message: string, type: 'success' | 'error', duration = 3000) => {
    const id = ++toastId;
    setToasts((prev) => [...prev, { message, type, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const { data: profiles = [], isLoading: loadingProfiles } = useQuery({
    queryKey: ['profiles'],
    queryFn: api.getProfiles,
  });

  const { data: groups = [], isLoading: loadingGroups } = useQuery({
    queryKey: ['groups'],
    queryFn: api.getGroups,
  });

  const launchProfile = useMutation({
    mutationFn: api.launchProfile,
    onSuccess: (data: any) => {
      if (data?.warnings?.length) {
        showToast(`Launched with warnings: ${data.warnings.join('; ')}`, 'error', 5000);
      } else {
        showToast('Launched!', 'success', 2000);
      }
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const launchGroup = useMutation({
    mutationFn: api.launchGroup,
    onSuccess: () => {
      showToast('Launched!', 'success', 2000);
      queryClient.invalidateQueries({ queryKey: ['profiles'] });
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const toggleFavorite = useMutation({
    mutationFn: ({ id, isFavorite }: { id: string; isFavorite: boolean }) =>
      api.updateProfile(id, { isFavorite }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profiles'] }),
  });

  const deleteProfile = useMutation({
    mutationFn: api.deleteProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profiles'] }),
  });

  const deleteGroup = useMutation({
    mutationFn: api.deleteGroup,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups'] }),
  });

  const cloneProfile = useMutation({
    mutationFn: api.cloneProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profiles'] }),
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const cloneGroup = useMutation({
    mutationFn: api.cloneGroup,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups'] }),
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const reorderProfiles = useMutation({
    mutationFn: api.reorderProfiles,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profiles'] }),
  });

  const reorderGroups = useMutation({
    mutationFn: api.reorderGroups,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups'] }),
  });

  // Build a profile lookup for group tab resolution
  const profileMap = new Map<string, string>();
  profiles.forEach((p: any) => {
    profileMap.set(p.id, p.name);
  });

  const matchesSearch = (item: any): boolean => {
    if (!search) return true;
    const q = search.toLowerCase();
    const name = (item.name || '').toLowerCase();
    const tags = (item.tags || []).join(' ').toLowerCase();
    return name.includes(q) || tags.includes(q);
  };

  const sortedProfiles = [...profiles].sort((a: any, b: any) => {
    if (a.isFavorite && !b.isFavorite) return -1;
    if (!a.isFavorite && b.isFavorite) return 1;
    return (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity);
  });
  const sortedGroups = [...groups].sort((a: any, b: any) => (a.sortOrder ?? Infinity) - (b.sortOrder ?? Infinity));

  const filteredProfiles = sortedProfiles.filter(matchesSearch);
  const filteredGroups = sortedGroups.filter(matchesSearch);

  // Compute min-width for list view name column so Launch buttons align
  const listNameWidth = useMemo(() => {
    const longest = filteredProfiles.reduce((max: number, p: any) => Math.max(max, (p.name || '').length), 0);
    return `${Math.ceil(longest * 0.55 + 2)}em`;
  }, [filteredProfiles]);

  const profileIds = filteredProfiles.map((p: any) => p.id);
  const groupIds = filteredGroups.map((g: any) => g.id);

  const handleProfileDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = profileIds.indexOf(active.id as string);
    const newIndex = profileIds.indexOf(over.id as string);
    if (oldIndex === -1 || newIndex === -1) return;
    const newIds = [...profileIds];
    newIds.splice(oldIndex, 1);
    newIds.splice(newIndex, 0, active.id as string);
    reorderProfiles.mutate(newIds);
  };

  const handleGroupDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = groupIds.indexOf(active.id as string);
    const newIndex = groupIds.indexOf(over.id as string);
    if (oldIndex === -1 || newIndex === -1) return;
    const newIds = [...groupIds];
    newIds.splice(oldIndex, 1);
    newIds.splice(newIndex, 0, active.id as string);
    reorderGroups.mutate(newIds);
  };

  if (loadingProfiles || loadingGroups) {
    return <div className="text-surface-400">Loading...</div>;
  }

  const sortingStrategy = viewMode === 'grid' ? rectSortingStrategy : verticalListSortingStrategy;

  return (
    <div className="space-y-8">
      {/* Toast container */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-2 rounded-lg text-sm font-medium shadow-lg animate-fade-in ${
              toast.type === 'success'
                ? 'bg-green-600 text-white'
                : 'bg-red-600 text-white'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>

      {/* Search bar + view toggle */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Search profiles and groups by name or tag..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-surface-900 border border-surface-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-blue-500 transition-colors"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-500 hover:text-white text-sm"
            >
              Clear
            </button>
          )}
        </div>
        <div className="flex border border-surface-700 rounded-lg overflow-hidden shrink-0">
          <button
            onClick={() => setViewMode('grid')}
            className={`px-3 py-2 text-sm transition-colors ${viewMode === 'grid' ? 'bg-surface-700 text-white' : 'bg-surface-900 text-surface-500 hover:text-white'}`}
            title="Grid view"
          >
            &#9638;
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={`px-3 py-2 text-sm transition-colors ${viewMode === 'list' ? 'bg-surface-700 text-white' : 'bg-surface-900 text-surface-500 hover:text-white'}`}
            title="List view"
          >
            &#9776;
          </button>
        </div>
      </div>

      {/* Profiles Section */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold">Profiles</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-surface-400">{filteredProfiles.length} profiles</span>
            <Link
              to="/profiles/new"
              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-sm rounded-lg font-medium transition-colors"
            >
              + New Profile
            </Link>
          </div>
        </div>

        {profiles.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-surface-700 rounded-xl">
            <p className="text-lg font-medium mb-2">Welcome to Terminal Manager</p>
            <p className="text-sm text-surface-400 mb-6">
              Import your existing Windows Terminal profiles to get started,<br />
              or create a new one from scratch.
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={() => {
                  api.getWTProfiles().then((wt: any[]) => {
                    if (wt.length === 0) {
                      showToast('No Windows Terminal profiles found to import', 'error');
                      return;
                    }
                    const guids = wt.map((p: any) => p.guid);
                    api.importWTProfiles(guids).then(() => {
                      queryClient.invalidateQueries({ queryKey: ['profiles'] });
                      showToast(`Imported ${guids.length} profile(s) from Windows Terminal`, 'success');
                    });
                  });
                }}
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-sm rounded-lg font-medium transition-colors"
              >
                Import from Windows Terminal
              </button>
              <Link
                to="/profiles/new"
                className="px-6 py-2.5 bg-surface-700 hover:bg-surface-600 text-sm rounded-lg font-medium transition-colors"
              >
                Create New Profile
              </Link>
            </div>
          </div>
        ) : filteredProfiles.length === 0 ? (
          <div className="text-center py-8 text-surface-500">
            <p className="text-sm">No profiles match "{search}"</p>
          </div>
        ) : (
          <DndContext collisionDetection={closestCenter} onDragEnd={handleProfileDragEnd}>
            <SortableContext items={profileIds} strategy={sortingStrategy}>
              {viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {filteredProfiles.map((profile: any) => (
                    <SortableItem key={profile.id} id={profile.id}>
                      <div
                        className="bg-surface-800 border border-surface-700 rounded-lg overflow-hidden hover:border-surface-500 transition-colors group h-[140px] relative"
                        style={profile.tabColor ? { borderLeftWidth: '3px', borderLeftColor: profile.tabColor } : undefined}
                      >
                        <div
                          className="flex items-center gap-2 px-4 py-2 -mx-px -mt-px rounded-t-lg"
                          style={{ backgroundColor: profile.tabColor ? `${profile.tabColor}30` : 'rgb(15 23 42 / 0.6)' }}
                        >
                          <button
                            onClick={() => toggleFavorite.mutate({ id: profile.id, isFavorite: !profile.isFavorite })}
                            className={`text-sm shrink-0 transition-colors ${profile.isFavorite ? 'text-yellow-400' : 'text-surface-500 hover:text-yellow-400'}`}
                            title={profile.isFavorite ? 'Unpin' : 'Pin to top'}
                          >
                            {profile.isFavorite ? '\u2605' : '\u2606'}
                          </button>
                          {profile.icon && <ProfileIcon icon={profile.icon} />}
                          <h3 className="font-medium text-sm line-clamp-2">{profile.name}</h3>
                          <button
                            onClick={() => launchProfile.mutate(profile.id)}
                            className="ml-auto px-2.5 py-0.5 bg-blue-600 hover:bg-blue-500 text-[10px] rounded font-medium transition-colors shrink-0"
                          >
                            Launch
                          </button>
                        </div>
                        {profile.wtGuid && (
                          <span className="absolute bottom-1.5 left-4 w-1.5 h-1.5 rounded-full bg-green-500" title="Synced to WT" />
                        )}
                        <div className="flex">
                          <div className="flex-1 min-w-0 px-4 py-2">
                            {(profile.startingDirectory || profile.colorScheme || profile.startupCommand) && (
                              <div className="space-y-0.5">
                                {profile.startingDirectory && (
                                  <div className="text-xs text-surface-400 truncate" title={profile.startingDirectory}>
                                    {profile.startingDirectory.replace(/^.*[/\\]/, '')}
                                  </div>
                                )}
                                {profile.colorScheme && (
                                  <div className="text-xs text-surface-400">{profile.colorScheme}</div>
                                )}
                                {profile.startupCommand && (
                                  <div className="text-xs text-surface-400 truncate" title={profile.startupCommand}>
                                    $ {profile.startupCommand}
                                  </div>
                                )}
                              </div>
                            )}
                            {profile.tags && profile.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {profile.tags.map((tag: string) => (
                                  <span key={tag} className="text-xs px-1.5 bg-surface-900 text-surface-500 rounded">{tag}</span>
                                ))}
                              </div>
                            )}
                            {(profile.lastLaunchedAt || profile.notes) && (
                              <div className="flex items-center gap-2 mt-1">
                                {profile.lastLaunchedAt && (
                                  <span className="text-xs text-surface-600">Launched {timeAgo(profile.lastLaunchedAt)}</span>
                                )}
                                {profile.notes && (
                                  <span className="text-xs text-surface-600 truncate" title={profile.notes}>{'\uD83D\uDCDD'} {profile.notes}</span>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col gap-0.5 px-1.5 py-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Link
                              to={`/profiles/${profile.id}/edit`}
                              className="px-2 py-0.5 bg-surface-700 hover:bg-surface-600 text-[10px] rounded transition-colors text-center"
                            >
                              Edit
                            </Link>
                            <button
                              onClick={() => cloneProfile.mutate(profile.id)}
                              className="px-2 py-0.5 bg-surface-700 hover:bg-surface-600 text-[10px] rounded transition-colors"
                            >
                              Clone
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Delete "${profile.name}"?`)) {
                                  deleteProfile.mutate(profile.id);
                                }
                              }}
                              className="px-2 py-0.5 bg-surface-700 hover:bg-red-900/50 hover:text-red-400 text-[10px] rounded transition-colors"
                            >
                              Delete
                          </button>
                        </div>
                        </div>
                      </div>
                    </SortableItem>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  {filteredProfiles.map((profile: any) => (
                    <SortableItem key={profile.id} id={profile.id}>
                      <div
                        className="bg-surface-800 border border-surface-700 rounded-lg hover:border-surface-500 transition-colors group flex items-center"
                        style={profile.tabColor ? { borderLeftWidth: '3px', borderLeftColor: profile.tabColor } : undefined}
                      >
                        <div className="flex items-center gap-2 px-3 py-2 shrink-0">
                          <button
                            onClick={() => toggleFavorite.mutate({ id: profile.id, isFavorite: !profile.isFavorite })}
                            className={`text-sm shrink-0 transition-colors ${profile.isFavorite ? 'text-yellow-400' : 'text-surface-500 hover:text-yellow-400'}`}
                            title={profile.isFavorite ? 'Unpin' : 'Pin to top'}
                          >
                            {profile.isFavorite ? '\u2605' : '\u2606'}
                          </button>
                          {profile.icon && <ProfileIcon icon={profile.icon} size="text-base" />}
                          <span className="font-medium text-sm whitespace-nowrap" style={{ minWidth: listNameWidth }}>{profile.name}</span>
                          <button
                            onClick={() => launchProfile.mutate(profile.id)}
                            className="px-2.5 py-0.5 bg-blue-600 hover:bg-blue-500 text-[10px] rounded font-medium transition-colors shrink-0"
                          >
                            Launch
                          </button>
                        </div>
                        <div className="flex items-center gap-3 flex-1 min-w-0 px-2 py-2 text-xs text-surface-400">
                          {profile.startingDirectory && (
                            <span className="truncate" title={profile.startingDirectory}>
                              {profile.startingDirectory.replace(/^.*[/\\]/, '')}
                            </span>
                          )}
                          {profile.colorScheme && (
                            <span className="shrink-0">{profile.colorScheme}</span>
                          )}
                          {profile.startupCommand && (
                            <span className="truncate" title={profile.startupCommand}>$ {profile.startupCommand}</span>
                          )}
                          {profile.lastLaunchedAt && (
                            <span className="text-surface-600 shrink-0">{timeAgo(profile.lastLaunchedAt)}</span>
                          )}
                          {profile.notes && (
                            <span className="text-surface-600 shrink-0" title={profile.notes}>{'\uD83D\uDCDD'}</span>
                          )}
                          {profile.wtGuid && (
                            <span className="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0" title="Synced to WT" />
                          )}
                        </div>
                        <div className="flex gap-1 px-2 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Link
                            to={`/profiles/${profile.id}/edit`}
                            className="px-2 py-0.5 bg-surface-700 hover:bg-surface-600 text-[10px] rounded transition-colors text-center"
                          >
                            Edit
                          </Link>
                          <button
                            onClick={() => cloneProfile.mutate(profile.id)}
                            className="px-2 py-0.5 bg-surface-700 hover:bg-surface-600 text-[10px] rounded transition-colors"
                          >
                            Clone
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete "${profile.name}"?`)) {
                                deleteProfile.mutate(profile.id);
                              }
                            }}
                            className="px-2 py-0.5 bg-surface-700 hover:bg-red-900/50 hover:text-red-400 text-[10px] rounded transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </SortableItem>
                  ))}
                </div>
              )}
            </SortableContext>
          </DndContext>
        )}
      </section>

      {/* Groups Section */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold">Session Groups</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-surface-400">{filteredGroups.length} groups</span>
            <Link
              to="/groups/new"
              className="px-4 py-1.5 bg-green-600 hover:bg-green-500 text-sm rounded-lg font-medium transition-colors"
            >
              + New Group
            </Link>
          </div>
        </div>

        {groups.length === 0 ? (
          <div className="text-center py-12 text-surface-500 border border-dashed border-surface-700 rounded-xl">
            <p className="mb-2">No session groups yet.</p>
            <p className="text-sm">
              <Link to="/groups/new" className="text-blue-400 hover:underline">Create one</Link>
              {' to launch multiple tabs at once.'}
            </p>
          </div>
        ) : filteredGroups.length === 0 ? (
          <div className="text-center py-8 text-surface-500">
            <p className="text-sm">No groups match "{search}"</p>
          </div>
        ) : (
          <DndContext collisionDetection={closestCenter} onDragEnd={handleGroupDragEnd}>
            <SortableContext items={groupIds} strategy={sortingStrategy}>
              {viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                  {filteredGroups.map((group: any) => {
                    const tabNames = (group.tabs || []).map((tab: any) => {
                      const firstName = profileMap.get(tab.panes?.[0]?.profileId) || '?';
                      return tab.panes?.length > 1 ? `${firstName}+${tab.panes.length - 1}` : firstName;
                    });
                    const totalTabs = tabNames.length;

                    return (
                      <SortableItem key={group.id} id={group.id}>
                        <div
                          className="bg-surface-900 border border-surface-800 rounded-lg px-4 py-3 hover:border-surface-600 transition-colors group"
                          style={group.color ? { borderLeftWidth: '3px', borderLeftColor: group.color } : undefined}
                        >
                          <div className="flex items-center gap-2.5 mb-1.5">
                            <span className="text-lg shrink-0">{group.icon || '\uD83D\uDCC1'}</span>
                            <h3 className="font-medium text-sm truncate">{group.name}</h3>
                            <span className="text-xs text-surface-500 shrink-0 ml-auto">
                              {totalTabs} tab{totalTabs !== 1 ? 's' : ''}
                            </span>
                          </div>

                          <p className="text-xs text-surface-500 truncate mb-1.5" title={tabNames.join(' \u2192 ')}>
                            {tabNames.join(' \u2192 ')}
                          </p>

                          <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => launchGroup.mutate(group.id)}
                              className="flex-1 px-2 py-1 bg-green-600 hover:bg-green-500 text-xs rounded font-medium transition-colors"
                            >
                              Launch
                            </button>
                            <Link
                              to={`/groups/${group.id}/edit`}
                              className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-xs rounded transition-colors text-center"
                            >
                              Edit
                            </Link>
                            <button
                              onClick={() => cloneGroup.mutate(group.id)}
                              className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-xs rounded transition-colors"
                            >
                              Clone
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Delete group "${group.name}"?`)) {
                                  deleteGroup.mutate(group.id);
                                }
                              }}
                              className="px-2 py-1 bg-surface-800 hover:bg-red-900/50 hover:text-red-400 text-xs rounded transition-colors"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </SortableItem>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  {filteredGroups.map((group: any) => {
                    const tabNames = (group.tabs || []).map((tab: any) => {
                      const firstName = profileMap.get(tab.panes?.[0]?.profileId) || '?';
                      return tab.panes?.length > 1 ? `${firstName}+${tab.panes.length - 1}` : firstName;
                    });
                    const totalTabs = tabNames.length;

                    return (
                      <SortableItem key={group.id} id={group.id}>
                        <div
                          className="bg-surface-900 border border-surface-800 rounded-lg px-4 py-2 hover:border-surface-600 transition-colors group flex items-center gap-3"
                          style={group.color ? { borderLeftWidth: '3px', borderLeftColor: group.color } : undefined}
                        >
                          <span className="text-base shrink-0">{group.icon || '\uD83D\uDCC1'}</span>
                          <span className="font-medium text-sm truncate min-w-[120px]">{group.name}</span>
                          <span className="text-xs text-surface-500 shrink-0">
                            {totalTabs} tab{totalTabs !== 1 ? 's' : ''}
                          </span>
                          <span className="text-xs text-surface-500 truncate" title={tabNames.join(' \u2192 ')}>
                            {tabNames.join(' \u2192 ')}
                          </span>
                          <div className="flex gap-1.5 ml-auto shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => launchGroup.mutate(group.id)}
                              className="px-2 py-1 bg-green-600 hover:bg-green-500 text-xs rounded font-medium transition-colors"
                            >
                              Launch
                            </button>
                            <Link
                              to={`/groups/${group.id}/edit`}
                              className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-xs rounded transition-colors text-center"
                            >
                              Edit
                            </Link>
                            <button
                              onClick={() => cloneGroup.mutate(group.id)}
                              className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-xs rounded transition-colors"
                            >
                              Clone
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Delete group "${group.name}"?`)) {
                                  deleteGroup.mutate(group.id);
                                }
                              }}
                              className="px-2 py-1 bg-surface-800 hover:bg-red-900/50 hover:text-red-400 text-xs rounded transition-colors"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </SortableItem>
                    );
                  })}
                </div>
              )}
            </SortableContext>
          </DndContext>
        )}
      </section>
    </div>
  );
}
