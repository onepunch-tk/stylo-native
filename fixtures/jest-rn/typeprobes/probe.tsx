// Probe against built .d.ts output: V13 (brand·spread·mutual assignability), V15 (augmentation, both main/core), V16 (Provider props union)
import * as React from 'react';
import { View } from 'react-native';
import { createStyleSheet, defineThemes, variants, useStyles, ThemeProvider, type ThemedSheet, type StylesOf } from 'stylo-native';
import { resolveStyles } from 'stylo-native/core';
import type { StyloTheme as CoreStyloTheme } from 'stylo-native/core';
import { light, dark } from '../__tests__/theme';

const { handles, store } = defineThemes({ light, dark }, 'light');
// V15: augmentation is visible from the core specifier too
const viaCore: CoreStyloTheme = light;
const accent: string = viaCore.colors.accent;
void accent;

const a = createStyleSheet((t) => ({ card: { backgroundColor: t.colors.bg }, v: variants({ axes: { on: { true: { opacity: 0.5 } } } }) }));
const b = createStyleSheet((t) => ({ title: { color: t.colors.fg } }));
// @ts-expect-error factory typo (ValidSheet)
createStyleSheet((t) => ({ x: { paddin: t.space.md } }));
// @ts-expect-error static typo (S & SheetInput)
createStyleSheet({ x: { paddin: 1 } });

// V13(i): R inference
const sa = resolveStyles(a, handles.light);
const lit: 'row' | undefined = (createStyleSheet({ r: { flexDirection: 'row' } }).r.flexDirection);
void lit;
sa.v({ on: true });
// @ts-expect-error card is not on ThemedSheet
a.card;
type SA = StylesOf<typeof a>;
const sa2: SA = sa;
void sa2;
// V13(ii): spread downgrade
function C() {
  const s2 = useStyles({ ...a });
  // @ts-expect-error spread → static overload
  s2.card;
  const s = useStyles(a);
  return <View style={s.card} />;
}
void C;
// V13(iii): ThemedSheet<A> ↔ ThemedSheet<B> mutual assignability — if R is erased in the emitted .d.ts, the line below is no longer an error (results recorded in the report)
type A = StylesOf<typeof a>;
type B = StylesOf<typeof b>;
// @ts-expect-error V13(iii): public phantom __r?: R blocks mutual assignability (2026-09-14 decision)
const cross: ThemedSheet<A> = b as ThemedSheet<B>;
void cross;
// V16
const p1 = <ThemeProvider store={store}>x</ThemeProvider>;
const p2 = <ThemeProvider theme={handles.dark}>x</ThemeProvider>;
const p3 = <ThemeProvider>x</ThemeProvider>;
// @ts-expect-error store+theme specified together
const p4 = <ThemeProvider store={store} theme={handles.dark}>x</ThemeProvider>;
void [p1, p2, p3, p4, React];
