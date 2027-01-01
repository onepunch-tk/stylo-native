// Shared sheet definitions for scenarios. Of the 6 keys, 3 are theme-independent (static) and 3 are themed.
import { createContext, useLayoutEffect } from 'react';
import { StyleSheet } from 'react-native';
import { createStyleSheet } from 'stylo-native';
import { light, type AppTheme } from '../../theme';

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

/** (a) plain StyleSheet.create, module scope */
export const sheetA = StyleSheet.create(makeStyles(light));
/** (d) stylo themed definition, module scope */
export const sheetD = createStyleSheet((t) => makeStyles(t));
/** Theme object Context for the (b)·(c) baselines */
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
