// Unistyles 3 setup. The app entry (App.tsx) imports it before any StyleSheet.create.
import { StyleSheet } from 'react-native-unistyles';
import { dark, light } from './theme';

type AppThemes = { light: typeof light; dark: typeof dark };

declare module 'react-native-unistyles' {
  export interface UnistylesThemes extends AppThemes {}
}

StyleSheet.configure({
  themes: { light, dark },
  settings: { initialTheme: 'light' },
});
