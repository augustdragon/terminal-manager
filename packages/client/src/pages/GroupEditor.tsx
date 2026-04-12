import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import FormField from '../components/FormField';
import ColorPickerField from '../components/ColorPickerField';

// --- Form state types ---

interface PaneForm {
  key: string;
  profileId: string;
  startingDirectory?: string;
  splitDirection?: 'horizontal' | 'vertical';
  splitSize?: number;
}

interface TabForm {
  key: string;
  title?: string;
  panes: PaneForm[];
}

interface GroupForm {
  name: string;
  icon?: string;
  color?: string;
  tabs: TabForm[];
  tags?: string[];
}

// --- Helpers ---

const genKey = () => Math.random().toString(36).slice(2);

function makeEmptyPane(): PaneForm {
  return { key: genKey(), profileId: '' };
}

function makeEmptyTab(): TabForm {
  return { key: genKey(), panes: [makeEmptyPane()] };
}

const defaultForm: GroupForm = {
  name: '',
  tabs: [makeEmptyTab()],
};

/** Build a simplified wt.exe preview string from the current form state */
function buildPreview(form: GroupForm, profiles: { id: string; name: string }[]): string {
  const profileName = (id: string) => {
    const p = profiles.find((pr) => pr.id === id);
    return p ? p.name : '(none)';
  };

  const lines: string[] = ['wt.exe'];

  form.tabs.forEach((tab, tabIdx) => {
    const rootName = profileName(tab.panes[0]?.profileId ?? '');
    const tabTitle = tab.title || rootName;

    tab.panes.forEach((pane, paneIdx) => {
      if (!pane.profileId) return;

      const parts: string[] = [];

      if (tabIdx === 0 && paneIdx === 0) {
        // first pane of first tab — just profile + dir
      } else if (paneIdx === 0) {
        parts.push('; new-tab');
      } else {
        const dir = pane.splitDirection === 'horizontal' ? '-H' : '-V';
        parts.push(`; split-pane ${dir}`);
      }

      parts.push(`-p "${profileName(pane.profileId)}"`);

      if (pane.startingDirectory) {
        parts.push(`-d "${pane.startingDirectory}"`);
      }

      parts.push(`--title "${tabTitle}"`);

      lines.push('  ' + parts.join(' '));
    });
  });

  return lines.join('\n');
}

// --- Component ---

export default function GroupEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEditing = !!id;

  const [form, setForm] = useState<GroupForm>(defaultForm);
  const [tagInput, setTagInput] = useState('');
  const [expandedTabs, setExpandedTabs] = useState<Record<string, boolean>>({});

  // Load existing group
  const { data: existingGroup } = useQuery({
    queryKey: ['group', id],
    queryFn: () => api.getGroup(id!),
    enabled: isEditing,
  });

  // Load profiles for the selector dropdowns
  const { data: profiles = [] } = useQuery({
    queryKey: ['profiles'],
    queryFn: () => api.getProfiles(),
  });

  // Seed form from existing group
  useEffect(() => {
    if (existingGroup) {
      const tabs = (existingGroup.tabs || []).map((tab: any) => ({
        key: genKey(),
        title: tab.title,
        panes: (tab.panes || []).map((pane: any) => ({
          key: genKey(),
          profileId: pane.profileId,
          startingDirectory: pane.startingDirectory,
          splitDirection: pane.splitDirection,
          splitSize: pane.splitSize,
        })),
      }));
      setForm({
        name: existingGroup.name,
        icon: existingGroup.icon,
        color: existingGroup.color,
        tags: existingGroup.tags,
        tabs,
      });
      // Expand all tabs on load for edit mode
      const expanded: Record<string, boolean> = {};
      tabs.forEach((tab: any) => {
        expanded[tab.key] = true;
      });
      setExpandedTabs(expanded);
    }
  }, [existingGroup]);

  // Expand the first tab by default on create
  useEffect(() => {
    if (!isEditing && form.tabs.length > 0) {
      setExpandedTabs({ [form.tabs[0].key]: true });
    }
    // Only run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Preview ---

  const { data: serverPreview } = useQuery({
    queryKey: ['groupPreview', id],
    queryFn: () => api.previewGroupCommand(id!),
    enabled: isEditing,
  });

  const previewCommand = useMemo(() => {
    // For unsaved / modified forms, build client-side
    return buildPreview(form, profiles);
  }, [form, profiles]);

  // --- Mutations ---

  const saveMutation = useMutation({
    mutationFn: (data: GroupForm) => {
      // Strip React keys and build API payload
      const tabs = data.tabs.map((tab) => ({
        title: tab.title || undefined,
        panes: tab.panes.map((pane) => ({
          profileId: pane.profileId,
          startingDirectory: pane.startingDirectory || undefined,
          splitDirection: pane.splitDirection || undefined,
          splitSize: pane.splitSize || undefined,
        })),
      }));

      if (isEditing) {
        // For updates: send null to clear optional fields
        const payload: Record<string, unknown> = {
          name: data.name,
          icon: data.icon ?? null,
          color: data.color ?? null,
          tags: data.tags && data.tags.length > 0 ? data.tags : null,
          tabs,
        };
        return api.updateGroup(id!, payload);
      }

      // For creates: omit undefined fields (don't send null)
      const payload: Parameters<typeof api.createGroup>[0] = { name: data.name, tabs };
      if (data.icon) payload.icon = data.icon;
      if (data.color) payload.color = data.color;
      if (data.tags && data.tags.length > 0) payload.tags = data.tags;
      return api.createGroup(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['groups'] });
      await queryClient.invalidateQueries({ queryKey: ['group', id] });
      navigate('/');
    },
  });

  // --- Form helpers ---

  const updateTab = (tabKey: string, patch: Partial<TabForm>) => {
    setForm((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) => (t.key === tabKey ? { ...t, ...patch } : t)),
    }));
  };

  const updatePane = (tabKey: string, paneKey: string, patch: Partial<PaneForm>) => {
    setForm((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) =>
        t.key === tabKey
          ? { ...t, panes: t.panes.map((p) => (p.key === paneKey ? { ...p, ...patch } : p)) }
          : t,
      ),
    }));
  };

  const addTab = () => {
    const newTab = makeEmptyTab();
    setForm((prev) => ({ ...prev, tabs: [...prev.tabs, newTab] }));
    setExpandedTabs((prev) => ({ ...prev, [newTab.key]: true }));
  };

  const removeTab = (tabKey: string) => {
    if (form.tabs.length <= 1) return;
    if (!confirm('Remove this tab?')) return;
    setForm((prev) => ({ ...prev, tabs: prev.tabs.filter((t) => t.key !== tabKey) }));
  };

  const addPane = (tabKey: string) => {
    setForm((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) =>
        t.key === tabKey
          ? { ...t, panes: [...t.panes, { key: genKey(), profileId: '', splitDirection: 'vertical' }] }
          : t,
      ),
    }));
  };

  const removePane = (tabKey: string, paneKey: string) => {
    setForm((prev) => ({
      ...prev,
      tabs: prev.tabs.map((t) =>
        t.key === tabKey ? { ...t, panes: t.panes.filter((p) => p.key !== paneKey) } : t,
      ),
    }));
  };

  const toggleTab = (tabKey: string) => {
    setExpandedTabs((prev) => ({ ...prev, [tabKey]: !prev[tabKey] }));
  };

  // --- Tags ---

  const addTag = () => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !form.tags?.includes(tag)) {
      setForm((prev) => ({ ...prev, tags: [...(prev.tags || []), tag] }));
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    const updated = (form.tags || []).filter((t) => t !== tag);
    setForm((prev) => ({ ...prev, tags: updated.length > 0 ? updated : undefined }));
  };

  // --- Validation ---

  const canSave =
    form.name.trim() !== '' &&
    form.tabs.length > 0 &&
    form.tabs.every((t) => t.panes.length > 0 && t.panes.every((p) => p.profileId !== ''));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    saveMutation.mutate(form);
  };

  // --- Profile selector widget ---

  const ProfileSelect = ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (v: string) => void;
  }) => (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 bg-surface-800 border border-surface-700 rounded-lg text-sm focus:outline-none focus:border-blue-500"
    >
      <option value="">Select a profile...</option>
      {profiles.map((p: any) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );

  // --- Render ---

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-sm text-surface-400 hover:text-white mb-2 inline-block"
          >
            &larr; Back to Dashboard
          </button>
          <h2 className="text-lg font-semibold">
            {isEditing ? `Edit: ${existingGroup?.name || '...'}` : 'New Session Group'}
          </h2>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-4 py-2 text-sm bg-surface-800 hover:bg-surface-700 rounded-lg transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSave || saveMutation.isPending}
            className="px-6 py-2 text-sm bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
          >
            {saveMutation.isPending ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Group'}
          </button>
        </div>
      </div>

      {saveMutation.isError && (
        <div className="mb-6 p-4 bg-red-900/30 border border-red-800 rounded-lg text-red-300 text-sm">
          {(saveMutation.error as Error).message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left column: Form */}
        <div className="lg:col-span-2 space-y-8">
          {/* General */}
          <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-5">
            <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">General</h3>
            <FormField
              label="Name"
              value={form.name}
              onChange={(v) => setForm((prev) => ({ ...prev, name: v || '' }))}
              placeholder="My Workspace"
            />
            <FormField
              label="Icon"
              value={form.icon}
              onChange={(v) => setForm((prev) => ({ ...prev, icon: v }))}
              placeholder="Emoji or icon path"
              helpText="Supports emoji characters or file paths"
            />
            <ColorPickerField
              label="Color"
              value={form.color}
              onChange={(v) => setForm((prev) => ({ ...prev, color: v }))}
              placeholder="#0078D4"
            />
          </section>

          {/* Tabs */}
          <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-5">
            <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Tabs</h3>

            <div className="space-y-4">
              {form.tabs.map((tab, tabIdx) => (
                <div
                  key={tab.key}
                  className="bg-surface-800 border border-surface-700 rounded-lg p-4"
                >
                  {/* Tab header — always visible */}
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => toggleTab(tab.key)}
                      className="flex items-center gap-2 text-sm font-medium text-surface-200 hover:text-white"
                    >
                      <span className={`transition-transform ${expandedTabs[tab.key] ? 'rotate-90' : ''}`}>
                        &#9654;
                      </span>
                      Tab {tabIdx + 1}{tab.title ? `: ${tab.title}` : ''}
                      <span className="text-surface-500 font-normal">
                        ({tab.panes.length} pane{tab.panes.length !== 1 ? 's' : ''})
                      </span>
                    </button>
                    {form.tabs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeTab(tab.key)}
                        className="text-xs text-surface-500 hover:text-red-400 transition-colors"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {/* Tab body — collapsible */}
                  {expandedTabs[tab.key] && (
                    <div className="mt-4 space-y-4">
                      <FormField
                        label="Tab Title"
                        value={tab.title}
                        onChange={(v) => updateTab(tab.key, { title: v })}
                        placeholder="Optional tab title"
                      />

                      {/* Panes */}
                      {tab.panes.map((pane, paneIdx) => (
                        <div
                          key={pane.key}
                          className="bg-surface-900 border border-surface-700 rounded-lg p-3 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-surface-400 uppercase tracking-wider">
                              {paneIdx === 0 ? 'Root Pane' : `Split Pane ${paneIdx}`}
                            </span>
                            {paneIdx > 0 && (
                              <button
                                type="button"
                                onClick={() => removePane(tab.key, pane.key)}
                                className="text-xs text-surface-500 hover:text-red-400 transition-colors"
                              >
                                Remove
                              </button>
                            )}
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-sm font-medium text-surface-300">Profile</label>
                            <ProfileSelect
                              value={pane.profileId}
                              onChange={(v) => updatePane(tab.key, pane.key, { profileId: v })}
                            />
                          </div>

                          {/* Split direction — only for non-root panes */}
                          {paneIdx > 0 && (
                            <div className="space-y-1.5">
                              <label className="block text-sm font-medium text-surface-300">
                                Split Direction
                              </label>
                              <div className="flex gap-2">
                                {(['horizontal', 'vertical'] as const).map((dir) => (
                                  <button
                                    key={dir}
                                    type="button"
                                    onClick={() => updatePane(tab.key, pane.key, { splitDirection: dir })}
                                    className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                                      pane.splitDirection === dir
                                        ? 'bg-blue-600 border-blue-500 text-white'
                                        : 'bg-surface-800 border-surface-700 text-surface-400 hover:text-white'
                                    }`}
                                  >
                                    {dir === 'horizontal' ? 'H' : 'V'}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Directory override — show on all panes when multiple exist */}
                          {tab.panes.length > 1 && (
                            <FormField
                              label="Directory Override"
                              value={pane.startingDirectory}
                              onChange={(v) => updatePane(tab.key, pane.key, { startingDirectory: v })}
                              placeholder="C:\projects\my-app"
                              mono
                            />
                          )}
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => addPane(tab.key)}
                        className="w-full py-2 text-sm text-surface-400 hover:text-white border border-dashed border-surface-700 hover:border-surface-500 rounded-lg transition-colors"
                      >
                        + Add Split Pane
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addTab}
              className="w-full py-2.5 text-sm text-surface-400 hover:text-white border border-dashed border-surface-700 hover:border-surface-500 rounded-lg transition-colors"
            >
              + Add Tab
            </button>
          </section>

          {/* Tags */}
          <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Tags</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="Add a tag..."
                className="flex-1 px-3 py-2 bg-surface-800 border border-surface-700 rounded-lg text-sm focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={addTag}
                className="px-4 py-2 bg-surface-700 hover:bg-surface-600 text-sm rounded-lg transition-colors"
              >
                Add
              </button>
            </div>
            {form.tags && form.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {form.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface-800 border border-surface-700 rounded-full text-sm"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="text-surface-500 hover:text-red-400"
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right column: Command Preview */}
        <div className="space-y-6">
          <div className="sticky top-24">
            <div className="bg-surface-900 border border-surface-800 rounded-xl p-6">
              <h4 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-3">
                Command Preview
              </h4>
              <pre className="text-sm font-mono text-surface-300 whitespace-pre-wrap break-all bg-surface-800 rounded-lg p-4 border border-surface-700 overflow-x-auto">
                {previewCommand || 'wt.exe\n  (configure tabs above)'}
              </pre>
              {isEditing && serverPreview?.command && (
                <div className="mt-4">
                  <h4 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-2">
                    Saved Command
                  </h4>
                  <pre className="text-xs font-mono text-surface-500 whitespace-pre-wrap break-all bg-surface-800 rounded-lg p-3 border border-surface-700 overflow-x-auto">
                    {serverPreview.command}
                  </pre>
                </div>
              )}
            </div>

            {/* Quick summary */}
            <div className="mt-4 p-4 bg-surface-900 border border-surface-800 rounded-xl">
              <h4 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-3">
                Group Summary
              </h4>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-surface-500">Tabs</dt>
                  <dd className="text-surface-300">{form.tabs.length}</dd>
                </div>
                <div>
                  <dt className="text-surface-500">Total Panes</dt>
                  <dd className="text-surface-300">
                    {form.tabs.reduce((sum, t) => sum + t.panes.length, 0)}
                  </dd>
                </div>
                {form.tags && form.tags.length > 0 && (
                  <div>
                    <dt className="text-surface-500">Tags</dt>
                    <dd className="text-surface-300">{form.tags.join(', ')}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
