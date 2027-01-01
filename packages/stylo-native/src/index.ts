// `stylo-native` main entry = core re-exports (excluding resolveStyles, __resetForTests, prewarm) + adapter.
export { createStyleSheet } from './core/sheet';
export { variants } from './core/variants';
export { defineThemes, createTheme, releaseTheme } from './core/theme';
export type { ThemedSheet, ThemeHandle } from './core/global';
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
} from './core/types';
export { useStyles } from './react/useStyles';
export { useTheme } from './react/useTheme';
export { ThemeProvider } from './react/ThemeProvider';
export type { ThemeProviderProps } from './react/ThemeProvider';
export { ThemeContext } from './react/context';
