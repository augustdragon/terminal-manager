interface FormFieldProps {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  placeholder?: string;
  type?: string;
  mono?: boolean;
  helpText?: string;
}

export default function FormField({ label, value, onChange, placeholder, type = 'text', mono, helpText }: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-surface-300">{label}</label>
      <input
        type={type}
        value={value || ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        placeholder={placeholder}
        className={`w-full px-3 py-2 bg-surface-800 border border-surface-700 rounded-lg text-sm focus:outline-none focus:border-blue-500 ${mono ? 'font-mono' : ''}`}
      />
      {helpText && <p className="text-xs text-surface-500">{helpText}</p>}
    </div>
  );
}
