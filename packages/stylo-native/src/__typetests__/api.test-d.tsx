// Type tests for tsc only (jest does not run them). Expected errors are pinned with @ts-expect-error.
import * as React from 'react';
import { Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import {
  createStyleSheet,
  defineThemes,
  variants,
  useStyles,
  ThemeProvider,
  createTheme,
  type StylesOf,
  type ThemedSheet,
} from '../index';
import { light, dark } from '../__tests__/theme';

const { handles, store } = defineThemes({ light, dark }, 'light');

// ---- static: S & SheetInput → detects typos in fresh literals ----
const st = createStyleSheet({ row: { flexDirection: 'row' }, gap: { width: 8 } });
const literal: 'row' = st.row.flexDirection; // preserves literal
void literal;
// @ts-expect-error paddin is not a ViewStyle/TextStyle/ImageStyle key
createStyleSheet({ a: { paddin: 1 } });

// ---- factory: ValidSheet<S> → typo detection ----
// @ts-expect-error paddin maps to never
createStyleSheet((t) => ({ a: { paddin: t.space.md } }));
const themed = createStyleSheet((t) => ({
  card: { backgroundColor: t.colors.bg, padding: t.space.md },
  row: { flexDirection: 'row' },
  button: variants({
    base: { borderRadius: 8 },
    axes: {
      tone: { primary: { backgroundColor: t.colors.accent }, ghost: {} },
      disabled: { true: { opacity: 0.4 } },
    },
    defaults: { tone: 'primary' },
  }),
  press: variants({ axes: { pressed: { true: { opacity: 0.6 } } } }),
  swatch: (color?: string) => ({ backgroundColor: color ?? t.colors.accent }),
}));

// ---- Direct reading of ThemedSheet keys = compile error ----
// @ts-expect-error card is not on ThemedSheet
themed.card;
// @ts-expect-error slots is @internal (present in the public type, but user code has no reason to read it) — here it is used to verify the brand
const _brand: ThemedSheet<{ nope: 1 }> = themed;
void _brand;

function Comp({ tone, disabled, cond }: { tone?: 'primary' | 'ghost'; disabled?: boolean; cond: boolean }) {
  const s = useStyles(themed);
  const a: 'row' = s.row.flexDirection; // preserves literal
  void a;
  // variant argument inference
  s.button();
  s.button({ tone, disabled });
  s.button({ tone: 'ghost' });
  // @ts-expect-error 'nope' is not a tone value
  s.button({ tone: 'nope' });
  // @ts-expect-error disabled is a boolean
  s.button({ disabled: 'x' });
  // @ts-expect-error unknown axis
  s.button({ size: 'sm' });
  // @ts-expect-error undeclared value in defaults
  variants({ axes: { tone: { a: {} } }, defaults: { tone: 'b' } });
  const v: StyleProp<ViewStyle> = s.button({ tone }); // Style union → StyleProp<ViewStyle>
  void v;
  const sw = s.swatch('red');
  void sw;
  // Pressable: declaring the pressed axis = opt-in; without it, TS2322
  const ok = <Pressable style={s.press} />;
  // @ts-expect-error a variant without a pressed axis does not match the Pressable callback type
  const bad = <Pressable style={s.button} />;
  void ok;
  void bad;
  // spread → downgraded to static overload → no keys
  const s2 = useStyles({ ...themed });
  // @ts-expect-error the spread def has no card
  s2.card;
  return <View style={[s.card, cond && s.row]} />;
}
void Comp;

// ---- StylesOf ----
type Props = { s: StylesOf<typeof themed>; st: StylesOf<typeof st> };
function Child({ s, st: st2 }: Props) {
  return <View style={[s.card, st2.row, s.button({ tone: 'ghost' })]} />;
}
void Child;

// ---- store.set name union, full createTheme shape ----
store.set('dark');
store.set(handles.light);
// @ts-expect-error typo
store.set('drak');
createTheme({ ...handles.light.theme, colors: { ...handles.light.theme.colors, accent: '#f0f' } });
// @ts-expect-error partial not allowed
createTheme({ colors: light.colors });

// ---- ThemeProviderProps discriminated union ----
const p1 = <ThemeProvider store={store}>x</ThemeProvider>;
const p2 = <ThemeProvider theme={handles.dark}>x</ThemeProvider>;
const p3 = <ThemeProvider>x</ThemeProvider>;
// @ts-expect-error store and theme cannot be specified together
const p4 = <ThemeProvider store={store} theme={handles.dark}>x</ThemeProvider>;
void [p1, p2, p3, p4, React];
