import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

interface ProfilePreviewProps {
  name: string;
  colorScheme?: string;
  tabColor?: string;
  backgroundImage?: string;
  backgroundImageOpacity?: number;
  font?: { face?: string; size?: number };
  opacity?: number;
  useAcrylic?: boolean;
}

export default function ProfilePreview(props: ProfilePreviewProps) {
  const { data: schemes = [] } = useQuery<any[]>({
    queryKey: ['schemes'],
    queryFn: api.getSchemes,
  });

  const scheme = schemes.find((s) => s.name === props.colorScheme);
  const bg = scheme?.background || '#0C0C0C';
  const fg = scheme?.foreground || '#CCCCCC';
  const fontFace = props.font?.face || 'Cascadia Mono, Consolas, monospace';
  const fontSize = props.font?.size || 12;

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-surface-300">Preview</label>
      <div className="rounded-xl overflow-hidden border border-surface-700">
        {/* Title bar */}
        <div className="flex items-center gap-2 px-3 py-2 bg-surface-800">
          {props.tabColor && (
            <div className="w-full h-0.5 rounded-full absolute bottom-0 left-0" style={{ backgroundColor: props.tabColor }} />
          )}
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-surface-600" />
            <div className="w-3 h-3 rounded-full bg-surface-600" />
            <div className="w-3 h-3 rounded-full bg-surface-600" />
          </div>
          <span className="text-xs text-surface-400 ml-2">{props.name || 'Terminal'}</span>
          {props.tabColor && (
            <div className="ml-auto w-2 h-2 rounded-full" style={{ backgroundColor: props.tabColor }} />
          )}
        </div>
        {/* Terminal body */}
        <div
          className="relative p-4 min-h-[180px]"
          style={{
            backgroundColor: bg,
            opacity: props.opacity != null ? props.opacity / 100 : 1,
            fontFamily: fontFace,
            fontSize: `${fontSize}px`,
          }}
        >
          {props.backgroundImage && (
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage: `url("${props.backgroundImage}")`,
                opacity: props.backgroundImageOpacity ?? 0.15,
              }}
            />
          )}
          <div className="relative" style={{ color: fg }}>
            <div className="flex">
              <span style={{ color: scheme?.green || '#13A10E' }}>user@machine</span>
              <span style={{ color: fg }}>:</span>
              <span style={{ color: scheme?.blue || '#0037DA' }}>~/projects</span>
              <span style={{ color: fg }}>$</span>
            </div>
            <div className="mt-1 opacity-70">
              <span>README.md&nbsp;&nbsp;src/&nbsp;&nbsp;package.json&nbsp;&nbsp;node_modules/</span>
            </div>
            <div className="flex mt-1">
              <span style={{ color: scheme?.green || '#13A10E' }}>user@machine</span>
              <span style={{ color: fg }}>:</span>
              <span style={{ color: scheme?.blue || '#0037DA' }}>~/projects</span>
              <span style={{ color: fg }}>$ </span>
              <span className="animate-pulse">&#9610;</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
