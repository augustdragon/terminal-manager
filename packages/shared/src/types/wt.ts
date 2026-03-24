/** A profile as it appears in Windows Terminal settings.json */
export interface WTProfile {
  guid: string;
  name: string;
  commandline?: string;
  startingDirectory?: string;
  icon?: string;
  colorScheme?: string;
  tabColor?: string;
  backgroundImage?: string;
  backgroundImageOpacity?: number;
  font?: { face?: string; size?: number; weight?: string };
  opacity?: number;
  useAcrylic?: boolean;
  hidden?: boolean;
  source?: string;
  [key: string]: unknown;
}

/** A color scheme in Windows Terminal settings.json */
export interface WTColorScheme {
  name: string;
  foreground: string;
  background: string;
  cursorColor?: string;
  selectionBackground?: string;
  black: string;
  red: string;
  green: string;
  yellow: string;
  blue: string;
  purple: string;
  cyan: string;
  white: string;
  brightBlack: string;
  brightRed: string;
  brightGreen: string;
  brightYellow: string;
  brightBlue: string;
  brightPurple: string;
  brightCyan: string;
  brightWhite: string;
  [key: string]: unknown;
}

/** Windows Terminal settings.json root structure */
export interface WTSettings {
  defaultProfile?: string;
  profiles: {
    defaults: Partial<WTProfile>;
    list: WTProfile[];
  };
  schemes: WTColorScheme[];
  [key: string]: unknown;
}
