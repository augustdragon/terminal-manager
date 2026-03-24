interface ToggleFieldProps {
  label: string;
  value: boolean | undefined;
  onChange: (value: boolean | undefined) => void;
  helpText?: string;
}

export default function ToggleField({ label, value, onChange, helpText }: ToggleFieldProps) {
  const isOn = value ?? false;

  return (
    <div className="flex items-center justify-between">
      <div>
        <span className="text-sm font-medium text-surface-300">{label}</span>
        {helpText && <p className="text-xs text-surface-500 mt-0.5">{helpText}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        onClick={() => onChange(!isOn || undefined)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
          isOn ? 'bg-blue-600' : 'bg-surface-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
            isOn ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}
