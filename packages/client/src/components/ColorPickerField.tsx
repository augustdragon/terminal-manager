import { useState, useRef, useEffect } from 'react';
import { HexColorPicker } from 'react-colorful';

interface ColorPickerFieldProps {
  label: string;
  value: string | undefined;
  onChange: (color: string | undefined) => void;
  placeholder?: string;
}

export default function ColorPickerField({ label, value, onChange, placeholder }: ColorPickerFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-surface-300">{label}</label>
      <div className="relative" ref={popoverRef}>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="w-10 h-10 rounded-lg border-2 border-surface-600 hover:border-surface-400 transition-colors shrink-0"
            style={{ backgroundColor: value || '#000000' }}
          />
          <input
            type="text"
            value={value || ''}
            onChange={(e) => {
              const v = e.target.value;
              if (v === '') onChange(undefined);
              else if (/^#[0-9a-fA-F]{0,6}$/.test(v)) onChange(v);
            }}
            placeholder={placeholder || '#000000'}
            className="flex-1 px-3 py-2 bg-surface-800 border border-surface-700 rounded-lg text-sm font-mono focus:outline-none focus:border-blue-500"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="text-surface-500 hover:text-surface-300 text-sm"
            >
              Clear
            </button>
          )}
        </div>
        {isOpen && (
          <div className="absolute z-50 top-12 left-0 p-3 bg-surface-800 border border-surface-700 rounded-xl shadow-xl">
            <HexColorPicker color={value || '#000000'} onChange={onChange} />
          </div>
        )}
      </div>
    </div>
  );
}
