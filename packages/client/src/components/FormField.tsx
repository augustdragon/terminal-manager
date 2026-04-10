interface FormFieldProps {
  label: string;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  placeholder?: string;
  type?: string;
  mono?: boolean;
  multiline?: boolean;
  rows?: number;
  helpText?: string;
}

export default function FormField({ label, value, onChange, placeholder, type = 'text', mono, multiline, rows = 3, helpText }: FormFieldProps) {
  const className = `w-full px-3 py-2 bg-surface-800 border border-surface-700 rounded-lg text-sm focus:outline-none focus:border-blue-500 ${mono ? 'font-mono' : ''}`;
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-surface-300">{label}</label>
      {multiline ? (
        <textarea
          value={value || ''}
          onChange={(e) => onChange(e.target.value || undefined)}
          placeholder={placeholder}
          rows={rows}
          className={`${className} resize-none`}
        />
      ) : (
        <input
          type={type}
          value={value || ''}
          onChange={(e) => onChange(e.target.value || undefined)}
          placeholder={placeholder}
          className={className}
        />
      )}
      {helpText && <p className="text-xs text-surface-500">{helpText}</p>}
    </div>
  );
}
