// Shared baseline a (outside src/: outside the root of the Unistyles babel plugin, so react-native's View/Text are used as-is): sheet (same as makeStyles·sheetA in apps/benchmark), Sentinel for correctness checks, color comparison.
import { createContext, useLayoutEffect } from 'react';
import { StyleSheet, processColor } from 'react-native';
import { dark, light, type AppTheme } from '../src/theme';

export function makeStyles(t: AppTheme) {
  return {
    row: { flexDirection: 'row' as const, alignItems: 'center' as const, height: 20 },
    pad: { paddingHorizontal: 8, paddingVertical: 2 },
    bold: { fontWeight: '700' as const },
    card: { backgroundColor: t.colors.card, borderRadius: t.radius.sm },
    text: { color: t.colors.fg, fontSize: 12 },
    title: { color: t.colors.accent, fontSize: 12, marginLeft: t.space.sm },
  };
}
export type Styles = ReturnType<typeof makeStyles>;

/** (a) plain StyleSheet.create, module scope. S5's a prebuilds light/dark sheets and picks via the Context value */
export const sheetA = StyleSheet.create(makeStyles(light));
export const sheetADark = StyleSheet.create(makeStyles(dark));
export const ThemeObjCtx = createContext<AppTheme>(light);

/** For correctness checks: records rendered values in a layout effect (no render-body mutation → follows React Compiler rules) */
export const sentinelLog: Array<{ step: number; value: unknown }> = [];
export function Sentinel({ value, step }: { value: unknown; step: number }) {
  useLayoutEffect(() => {
    sentinelLog.push({ step, value });
  }, [value, step]);
  return null;
}
export function resetSentinel(): void {
  sentinelLog.length = 0;
}

/** backgroundColor of the rendered style (object or array). If it is already a color string, return it as-is */
export function bg(v: unknown): unknown {
  if (typeof v === 'string') return v;
  const f = StyleSheet.flatten(v as never) as { backgroundColor?: unknown } | undefined;
  return f ? f.backgroundColor : undefined;
}
/** true if the colors match even when color notations differ (hex string vs rgb string vs number converted by Unistyles's processColor) */
export function sameColor(a: unknown, b: string): boolean {
  const pb = processColor(b);
  if (typeof a === 'number') return a === pb;
  return typeof a === 'string' && processColor(a) === pb;
}
