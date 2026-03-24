import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

interface Shell {
  id: string;
  label: string;
  commandline: string;
}

interface ShellPickerProps {
  value: string | undefined;
  onChange: (commandline: string | undefined) => void;
}

export default function ShellPicker({ value, onChange }: ShellPickerProps) {
  const { data: shells = [] } = useQuery<Shell[]>({
    queryKey: ['shells'],
    queryFn: api.getShells,
  });

  // Determine if current value is a known shell or custom
  const matchedShell = shells.find((s) => s.commandline === value);
  const [isCustom, setIsCustom] = useState(false);

  // Auto-detect custom mode: if value is set but doesn't match any known shell
  useEffect(() => {
    if (value && shells.length > 0 && !matchedShell) {
      setIsCustom(true);
    }
  }, [value, shells, matchedShell]);

  if (isCustom) {
    return (
      <div className="space-y-1.5">
        <label className="block text-sm font-medium text-surface-300">Shell</label>
        <input
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value || undefined)}
          placeholder="C:\path\to\shell.exe"
          className="w-full px-3 py-2 bg-surface-800 border border-surface-700 rounded-lg text-sm font-mono focus:outline-none focus:border-blue-500"
        />
        <button
          type="button"
          onClick={() => { setIsCustom(false); onChange(undefined); }}
          className="text-xs text-blue-400 hover:text-blue-300"
        >
          Choose from list
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-surface-300">Shell</label>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="w-full px-3 py-2 bg-surface-800 border border-surface-700 rounded-lg text-sm focus:outline-none focus:border-blue-500"
      >
        <option value="">Default (inherited from Windows Terminal)</option>
        {shells.map((s) => (
          <option key={s.id} value={s.commandline}>{s.label}</option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => setIsCustom(true)}
        className="text-xs text-blue-400 hover:text-blue-300"
      >
        Use custom executable
      </button>
    </div>
  );
}
