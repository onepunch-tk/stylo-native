import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { createStyleSheet, createTheme, releaseTheme, ThemeProvider, useStyles, useTheme, type ThemeHandle } from 'stylo-native';
import { handles, store } from '../src/theme';

const styles = createStyleSheet((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg, padding: t.space.lg, gap: t.space.md },
  title: { color: t.colors.text, fontSize: 20, fontWeight: '600' },
  text: { color: t.colors.text, fontSize: 14 },
  row: { flexDirection: 'row', gap: t.space.sm, alignItems: 'center', flexWrap: 'wrap' },
  chip: { borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.sm, padding: t.space.xs },
  swatch: { width: 24, height: 24, borderRadius: t.radius.sm, backgroundColor: t.colors.accent },
  card: { backgroundColor: t.colors.card, borderRadius: t.radius.md, padding: t.space.md, gap: t.space.xs },
  button: { backgroundColor: t.colors.accent, borderRadius: t.radius.sm, padding: t.space.sm, alignItems: 'center' },
  label: { color: t.colors.bg, fontSize: 14, fontWeight: '600' },
}));

// Accent candidates for the user to choose from. Create the user theme by copying the light theme and changing only the accent.
const accents = ['#ff3b30', '#34c759', '#af52de'] as const;
const userName = 'user-1';

// Theme consumer. Place the same component in both global (store.set(handle)) and scoped (<ThemeProvider theme={handle}>).
function AccentCard({ label }: { label: string }) {
  const s = useStyles(styles);
  const t = useTheme();
  return (
    <View style={s.card}>
      <Text style={s.text}>{label}</Text>
      <View style={s.row}>
        <View style={s.swatch} />
        <Text style={s.text}>accent: {t.colors.accent}</Text>
      </View>
    </View>
  );
}

export default function UserThemeScreen() {
  const s = useStyles(styles);
  const t = useTheme();
  // Live user theme handle. Since it's used in rendering (scoped Provider), clear it to null in the same batch as release.
  const [handle, setHandle] = useState<ThemeHandle | null>(null);
  // The handle the store last announced = expected value. The theme returned by useTheme() = actual value.
  const [expected, setExpected] = useState<ThemeHandle | null>(null);
  const [lastRelease, setLastRelease] = useState<boolean | null>(null);
  const [initialRelease, setInitialRelease] = useState<boolean | null>(null);

  useEffect(() => {
    setExpected(store.get());
    return store.subscribe(setExpected);
  }, []);

  // Clean up the live user theme when leaving the screen. If left behind, createTheme with the same name on re-entry throws in dev (W24).
  useEffect(() => {
    if (handle === null) return undefined;
    return () => {
      if (handle.released) return;
      if (store.get() === handle) store.set('light');
      releaseTheme(handle);
    };
  }, [handle]);

  function apply(accent: string) {
    // If a theme with the same name is live, createTheme throws, so release it first. The current theme isn't released (false), so switch to light before that.
    if (handle !== null) {
      store.set('light');
      releaseTheme(handle);
    }
    const next = createTheme({ ...handles.light.theme, colors: { ...handles.light.theme.colors, accent } }, userName);
    store.set(next);
    setHandle(next);
  }

  function reset() {
    if (handle === null) return;
    store.set('light');
    setLastRelease(releaseTheme(handle) && handle.released);
    setHandle(null);
  }

  const name =
    t === handles.light.theme ? 'light' : t === handles.dark.theme ? 'dark' : handle !== null && t === handle.theme ? userName : '?';
  const applied = handle !== null && expected === handle;
  const failed =
    s.screen.backgroundColor !== t.colors.bg
      ? 'screen.backgroundColor !== theme.colors.bg'
      : expected !== null && t !== expected.theme
        ? `theme is ${name}, store says ${expected.name}`
        : applied && s.swatch.backgroundColor !== handle.theme.colors.accent
          ? 'swatch.backgroundColor !== user accent'
          : lastRelease === false
            ? 'releaseTheme(handle) did not release it'
            : initialRelease === true
              ? 'releaseTheme(initial) returned true'
              : null;

  return (
    <View style={s.screen}>
      <Text style={s.title}>user-theme</Text>
      <Text style={s.text}>theme: {name}</Text>
      <View style={s.row}>
        {accents.map((c) => (
          <Pressable key={c} style={[s.chip, { backgroundColor: c }]} onPress={() => apply(c)}>
            <Text style={s.label}>{c}</Text>
          </Pressable>
        ))}
        <Pressable style={s.chip} onPress={reset}>
          <Text style={s.text}>reset</Text>
        </Pressable>
      </View>
      <AccentCard label="global: store.set(handle)" />
      <ThemeProvider theme={handle ?? handles.light}>
        <AccentCard label={`scoped: <ThemeProvider theme={${handle === null ? 'handles.light' : 'handle'}}>`} />
      </ThemeProvider>
      <Pressable style={s.button} onPress={() => setInitialRelease(releaseTheme(handles.light))}>
        <Text style={s.label}>release initial</Text>
      </Pressable>
      <Text style={s.text}>releaseTheme(initial): {initialRelease === null ? '-' : String(initialRelease)}</Text>
      <Text style={s.text}>last release: {lastRelease === null ? '-' : String(lastRelease)}</Text>
      <Text style={s.text} testID="result">
        {expected === null ? 'PENDING' : failed === null ? 'PASS' : `FAIL: ${failed}`}
      </Text>
    </View>
  );
}
