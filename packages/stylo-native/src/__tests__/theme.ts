// Shared test theme. module augmentation merges into core's StyloTheme (a single interface).
export interface AppTheme {
  colors: { bg: string; fg: string; accent: string };
  space: { sm: number; md: number };
}
declare module '../core/types' {
  interface StyloTheme extends AppTheme {}
}
export const light = {
  colors: { bg: '#fff', fg: '#111', accent: '#06f' },
  space: { sm: 4, md: 8 },
} satisfies AppTheme;
export const dark = {
  colors: { bg: '#000', fg: '#eee', accent: '#6af' },
  space: { sm: 4, md: 8 },
} satisfies AppTheme;
