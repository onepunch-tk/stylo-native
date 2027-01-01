// `stylo-native/core` — no React imports. Only StyleSheet from react-native, in the single module ./rn.ts.
export { createStyleSheet, resolveStyles } from './sheet';
export { variants } from './variants';
export { defineThemes, createTheme, releaseTheme, prewarm } from './theme';
export { __resetForTests } from './global';
export type { ThemedSheet, ThemeHandle } from './global';
export type {
  StyloTheme,
  Style,
  Args,
  VariantDecl,
  VariantFn,
  VariantFnOf,
  Resolve,
  SheetInput,
  ValidSheet,
  StylesOf,
  ThemeStore,
} from './types';
