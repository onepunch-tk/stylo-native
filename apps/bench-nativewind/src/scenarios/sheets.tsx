// Shared scenario definitions: baseline a's sheet (same as makeStyles·sheetA in apps/benchmark), Sentinel for correctness checks, and ProbeView for recording NativeWind-resolved results.
import { createContext, useLayoutEffect, type ReactNode } from 'react';
import { StyleSheet, View, processColor, type StyleProp, type ViewStyle } from 'react-native';
import { cssInterop } from 'nativewind';
import { dark, light, type AppTheme } from '../theme';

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

/** View used only for item 0 that records in a layout effect the style NativeWind resolved from className and passed in (a cssInterop-registered component) */
function ProbeViewImpl({ style, step = 0, children }: { style?: StyleProp<ViewStyle>; step?: number; children?: ReactNode }) {
  const color = bg(style);
  useLayoutEffect(() => {
    sentinelLog.push({ step, value: color });
  }, [color, step]);
  return (
    <View style={style} cssInterop={false}>
      {children}
    </View>
  );
}
export const ProbeView = cssInterop(ProbeViewImpl, { className: 'style' });

/** backgroundColor of the rendered style (object or array). If it is already a color string, return it as-is */
export function bg(v: unknown): unknown {
  if (typeof v === 'string') return v;
  const f = StyleSheet.flatten(v as never) as { backgroundColor?: unknown } | undefined;
  return f ? f.backgroundColor : undefined;
}
/** true if the colors match even when the color string notations differ (hex vs rgb) */
export function sameColor(a: unknown, b: string): boolean {
  return typeof a === 'string' && processColor(a) === processColor(b);
}
