// Example app theme. StyloTheme module augmentation and defineThemes are declared once in the app, at module scope.
import { defineThemes } from 'stylo-native';

export interface AppTheme {
  colors: { bg: string; card: string; text: string; muted: string; accent: string; border: string };
  space: { xs: number; sm: number; md: number; lg: number };
  radius: { sm: number; md: number };
}
declare module 'stylo-native' {
  interface StyloTheme extends AppTheme {}
}

export const light: AppTheme = {
  colors: {
    bg: '#ffffff',
    card: '#f2f2f2',
    text: '#111111',
    muted: '#666666',
    accent: '#0066ff',
    border: '#dddddd',
  },
  space: { xs: 4, sm: 8, md: 12, lg: 16 },
  radius: { sm: 4, md: 12 },
};

export const dark: AppTheme = {
  colors: {
    bg: '#000000',
    card: '#1e1e1e',
    text: '#eeeeee',
    muted: '#999999',
    accent: '#66aaff',
    border: '#333333',
  },
  space: { xs: 4, sm: 8, md: 12, lg: 16 },
  radius: { sm: 4, md: 12 },
};

export const { handles, store } = defineThemes({ light, dark }, 'light');
