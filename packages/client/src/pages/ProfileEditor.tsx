import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import FormField from '../components/FormField';
import ColorPickerField from '../components/ColorPickerField';
import SchemePicker from '../components/SchemePicker';
import SliderField from '../components/SliderField';
import ToggleField from '../components/ToggleField';
import ProfilePreview from '../components/ProfilePreview';
import ShellPicker from '../components/ShellPicker';
import BrowseButton from '../components/BrowseButton';

interface ProfileForm {
  name: string;
  commandline?: string;
  startingDirectory?: string;
  icon?: string;
  colorScheme?: string;
  tabColor?: string;
  backgroundImage?: string;
  backgroundImageOpacity?: number;
  font?: { face?: string; size?: number };
  opacity?: number;
  useAcrylic?: boolean;
  startupCommand?: string;
  tags?: string[];
  notes?: string;
}

const defaultForm: ProfileForm = {
  name: '',
};

export default function ProfileEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isEditing = !!id;

  const [form, setForm] = useState<ProfileForm>(defaultForm);
  const [tagInput, setTagInput] = useState('');

  // Load existing profile for editing
  const { data: existingProfile } = useQuery({
    queryKey: ['profile', id],
    queryFn: () => api.getProfile(id!),
    enabled: isEditing,
  });

  // Load all profiles for duplicate detection
  const { data: allProfiles = [] } = useQuery({
    queryKey: ['profiles'],
    queryFn: api.getProfiles,
  });

  useEffect(() => {
    if (existingProfile) {
      setForm({
        name: existingProfile.name,
        commandline: existingProfile.commandline,
        startingDirectory: existingProfile.startingDirectory,
        icon: existingProfile.icon,
        colorScheme: existingProfile.colorScheme,
        tabColor: existingProfile.tabColor,
        backgroundImage: existingProfile.backgroundImage,
        backgroundImageOpacity: existingProfile.backgroundImageOpacity,
        font: existingProfile.font,
        opacity: existingProfile.opacity,
        useAcrylic: existingProfile.useAcrylic,
        startupCommand: existingProfile.startupCommand,
        tags: existingProfile.tags,
        notes: existingProfile.notes,
      });
    }
  }, [existingProfile]);

  const saveMutation = useMutation({
    mutationFn: (data: ProfileForm) => {
      if (isEditing) {
        // Convert undefined values to null so JSON.stringify preserves them
        // and the server knows to clear these fields
        const payload: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(data)) {
          payload[key] = value === undefined ? null : value;
        }
        return api.updateProfile(id!, payload);
      }
      return api.createProfile(data);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['profiles'] });
      await queryClient.invalidateQueries({ queryKey: ['profile', id] });
      navigate('/');
    },
  });

  const update = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateFont = (key: 'face' | 'size', value: string | number | undefined) => {
    setForm((prev) => {
      const font = { ...prev.font, [key]: value };
      // Clean up empty font object
      if (!font.face && !font.size) return { ...prev, font: undefined };
      return { ...prev, font };
    });
  };

  const addTag = () => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !form.tags?.includes(tag)) {
      update('tags', [...(form.tags || []), tag]);
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    const updated = (form.tags || []).filter((t) => t !== tag);
    update('tags', updated.length > 0 ? updated : undefined);
  };

  // Duplicate name detection
  const duplicateName = form.name.trim()
    ? allProfiles.find(
        (p: any) => p.name.toLowerCase() === form.name.trim().toLowerCase() && p.id !== id
      )
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    saveMutation.mutate(form);
  };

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
            {isEditing ? `Edit: ${existingProfile?.name || '...'}` : 'New Profile'}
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
            disabled={!form.name.trim() || saveMutation.isPending}
            className="px-6 py-2 text-sm bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
          >
            {saveMutation.isPending ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Profile'}
          </button>
        </div>
      </div>

      {saveMutation.isError && (
        <div className="mb-6 p-4 bg-red-900/30 border border-red-800 rounded-lg text-red-300 text-sm">
          {(saveMutation.error as Error).message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left column: Form fields */}
        <div className="lg:col-span-2 space-y-8">
          {/* Basic Settings */}
          <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-5">
            <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">General</h3>
            <FormField
              label="Name"
              value={form.name}
              onChange={(v) => update('name', v || '')}
              placeholder="My Custom Profile"
            />
            {duplicateName && (
              <p className="text-xs text-yellow-400 -mt-3">
                A profile named "{duplicateName.name}" already exists
              </p>
            )}
            <ShellPicker
              value={form.commandline}
              onChange={(v) => update('commandline', v)}
            />
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <FormField
                  label="Starting Directory"
                  value={form.startingDirectory}
                  onChange={(v) => update('startingDirectory', v)}
                  placeholder="C:\projects\my-app"
                  mono
                />
              </div>
              <BrowseButton
                type="directory"
                onSelect={(path) => update('startingDirectory', path)}
                initialDirectory={form.startingDirectory}
              />
            </div>
            <FormField
              label="Startup Command"
              value={form.startupCommand}
              onChange={(v) => update('startupCommand', v)}
              placeholder="claude, npm run dev, docker compose up, etc."
              mono
              helpText="Runs automatically when the session starts — shell stays open after"
            />
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <FormField
                  label="Icon"
                  value={form.icon}
                  onChange={(v) => update('icon', v)}
                  placeholder="Path to .ico/.png or emoji"
                  helpText="Supports file paths, URLs, or emoji characters"
                />
              </div>
              <BrowseButton
                type="file"
                onSelect={(path) => update('icon', path)}
                initialDirectory={form.icon ? undefined : undefined}
                filter="Icon Files (*.ico;*.png;*.jpg)|*.ico;*.png;*.jpg|All Files (*.*)|*.*"
                title="Select an icon"
              />
            </div>
          </section>

          {/* Appearance */}
          <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-5">
            <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Appearance</h3>
            <SchemePicker
              value={form.colorScheme}
              onChange={(v) => update('colorScheme', v)}
            />
            <ColorPickerField
              label="Tab Color"
              value={form.tabColor}
              onChange={(v) => update('tabColor', v)}
              placeholder="#0078D4"
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                label="Font Face"
                value={form.font?.face}
                onChange={(v) => updateFont('face', v)}
                placeholder="Cascadia Code"
              />
              <FormField
                label="Font Size"
                value={form.font?.size?.toString()}
                onChange={(v) => updateFont('size', v ? parseInt(v) : undefined)}
                placeholder="12"
                type="number"
              />
            </div>
            <SliderField
              label="Opacity"
              value={form.opacity}
              onChange={(v) => update('opacity', v)}
              min={0}
              max={100}
              defaultValue={100}
              unit="%"
            />
            <ToggleField
              label="Acrylic Effect"
              value={form.useAcrylic}
              onChange={(v) => update('useAcrylic', v)}
              helpText={
                form.useAcrylic && (form.opacity === undefined || form.opacity === 100)
                  ? 'Set opacity below 100% to see the acrylic blur'
                  : 'Blurred translucent background (requires opacity < 100%)'
              }
            />
          </section>

          {/* Background Image */}
          <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-5">
            <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Background Image</h3>
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <FormField
                  label="Image Path"
                  value={form.backgroundImage}
                  onChange={(v) => update('backgroundImage', v)}
                  placeholder="C:\images\background.png"
                  mono
                  helpText='Absolute path to .jpg, .png, or .gif — or "desktopWallpaper"'
                />
              </div>
              <BrowseButton
                type="file"
                onSelect={(path) => update('backgroundImage', path)}
                filter="Images (*.png;*.jpg;*.gif)|*.png;*.jpg;*.gif|All Files (*.*)|*.*"
                title="Select a background image"
              />
            </div>
            {form.backgroundImage && (
              <SliderField
                label="Image Opacity"
                value={form.backgroundImageOpacity}
                onChange={(v) => update('backgroundImageOpacity', v)}
                min={0}
                max={1}
                step={0.05}
                defaultValue={1}
              />
            )}
          </section>

          {/* Tags */}
          <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Tags</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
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

          {/* Notes */}
          <section className="bg-surface-900 border border-surface-800 rounded-xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-surface-300 uppercase tracking-wider">Notes</h3>
            <FormField
              label="Notes"
              value={form.notes}
              onChange={(v) => update('notes', v)}
              placeholder="Uses staging DB, needs VPN first, etc."
              multiline
              rows={3}
            />
          </section>
        </div>

        {/* Right column: Preview */}
        <div className="space-y-6">
          <div className="sticky top-24">
            <ProfilePreview
              name={form.name || 'Terminal'}
              colorScheme={form.colorScheme}
              tabColor={form.tabColor}
              backgroundImage={form.backgroundImage}
              backgroundImageOpacity={form.backgroundImageOpacity}
              font={form.font}
              opacity={form.opacity}
              useAcrylic={form.useAcrylic}
            />

            {/* Quick info */}
            <div className="mt-4 p-4 bg-surface-900 border border-surface-800 rounded-xl">
              <h4 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-3">Profile Summary</h4>
              <dl className="space-y-2 text-sm">
                {form.commandline && (
                  <div>
                    <dt className="text-surface-500">Shell</dt>
                    <dd className="font-mono text-surface-300 truncate">{form.commandline}</dd>
                  </div>
                )}
                {form.startingDirectory && (
                  <div>
                    <dt className="text-surface-500">Directory</dt>
                    <dd className="font-mono text-surface-300 truncate">{form.startingDirectory}</dd>
                  </div>
                )}
                {form.startupCommand && (
                  <div>
                    <dt className="text-surface-500">Startup</dt>
                    <dd className="font-mono text-surface-300 truncate">{form.startupCommand}</dd>
                  </div>
                )}
                {form.colorScheme && (
                  <div>
                    <dt className="text-surface-500">Scheme</dt>
                    <dd className="text-surface-300">{form.colorScheme}</dd>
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
