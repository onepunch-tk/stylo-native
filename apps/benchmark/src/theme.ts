// Benchmark app theme. StyloTheme module augmentation is done once in the app.
import { defineThemes } from 'stylo-native';

export interface AppTheme {
  colors: { bg: string; fg: string; accent: string; card: string };
  space: { sm: number; md: number; lg: number };
  radius: { sm: number; md: number };
}
declare module 'stylo-native' {
  interface StyloTheme extends AppTheme {}
}

export const light = {
  colors: { bg: '#ffffff', fg: '#111111', accent: '#0066ff', card: '#f2f2f2' },
  space: { sm: 4, md: 8, lg: 16 },
  radius: { sm: 4, md: 12 },
} satisfies AppTheme;

export const dark = {
  colors: { bg: '#000000', fg: '#eeeeee', accent: '#66aaff', card: '#1e1e1e' },
  space: { sm: 4, md: 8, lg: 16 },
  radius: { sm: 4, md: 12 },
} satisfies AppTheme;

export const { handles, store } = defineThemes({ light, dark }, 'light');
