interface SliderFieldProps {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  min: number;
  max: number;
  step?: number;
  defaultValue: number;
  unit?: string;
}

export default function SliderField({ label, value, onChange, min, max, step = 1, defaultValue, unit = '' }: SliderFieldProps) {
  const current = value ?? defaultValue;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-surface-300">{label}</label>
        <span className="text-sm text-surface-400 font-mono">{current}{unit}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={current}
        onChange={(e) => {
          const v = parseFloat(e.target.value);
          onChange(v === defaultValue ? undefined : v);
        }}
        className="w-full h-2 bg-surface-700 rounded-full appearance-none cursor-pointer accent-blue-500"
      />
    </div>
  );
}
