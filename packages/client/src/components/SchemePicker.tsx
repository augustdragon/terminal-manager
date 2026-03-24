import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

interface SchemePickerProps {
  value: string | undefined;
  onChange: (scheme: string | undefined) => void;
}

interface ColorScheme {
  name: string;
  foreground: string;
  background: string;
  black: string;
  red: string;
  green: string;
  yellow: string;
  blue: string;
  purple: string;
  cyan: string;
  white: string;
  brightRed: string;
  brightGreen: string;
  brightBlue: string;
  brightYellow: string;
  brightPurple: string;
  brightCyan: string;
}

function SchemePreview({ scheme }: { scheme: ColorScheme }) {
  const colors = [
    scheme.black, scheme.red, scheme.green, scheme.yellow,
    scheme.blue, scheme.purple, scheme.cyan, scheme.white,
  ];
  return (
    <div className="flex gap-0.5">
      {colors.map((color, i) => (
        <div
          key={i}
          className="w-3 h-3 rounded-sm"
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}

export default function SchemePicker({ value, onChange }: SchemePickerProps) {
  const { data: schemes = [] } = useQuery<ColorScheme[]>({
    queryKey: ['schemes'],
    queryFn: api.getSchemes,
  });

  const selected = schemes.find((s) => s.name === value);

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-surface-300">Color Scheme</label>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="w-full px-3 py-2 bg-surface-800 border border-surface-700 rounded-lg text-sm focus:outline-none focus:border-blue-500"
      >
        <option value="">None (use default)</option>
        {schemes.map((s) => (
          <option key={s.name} value={s.name}>{s.name}</option>
        ))}
      </select>
      {selected && (
        <div className="flex items-center gap-3 mt-2 p-2 bg-surface-800 rounded-lg">
          <SchemePreview scheme={selected} />
          <span className="text-xs text-surface-400">
            fg: {selected.foreground} / bg: {selected.background}
          </span>
        </div>
      )}
    </div>
  );
}
