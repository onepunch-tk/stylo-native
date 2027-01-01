import { useEffect, useState } from 'react';
import { Pressable, Text, View, useColorScheme } from 'react-native';
import { createStyleSheet, useStyles, useTheme } from 'stylo-native';
import { handles, store } from '../src/theme';

const styles = createStyleSheet((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg, padding: t.space.lg, gap: t.space.md },
  title: { color: t.colors.text, fontSize: 20, fontWeight: '600' },
  text: { color: t.colors.text, fontSize: 14 },
  row: { flexDirection: 'row', gap: t.space.sm },
  button: { backgroundColor: t.colors.accent, borderRadius: t.radius.sm, padding: t.space.sm, alignItems: 'center' },
  label: { color: t.colors.bg, fontSize: 14, fontWeight: '600' },
}));

const names = ['light', 'dark'] as const;

export default function ThemeSwitchScreen() {
  const s = useStyles(styles);
  const t = useTheme();
  const name = t === handles.light.theme ? 'light' : t === handles.dark.theme ? 'dark' : '?';
  // Following the system scheme is handled by the Appearance listener in the root layout via store.set. Here we only show whether it matches the current system scheme.
  const scheme = useColorScheme() ?? 'unknown';
  // The last theme name the store announced = expected value. The theme returned by useTheme() = actual value.
  const [expected, setExpected] = useState<string | null>(null);
  useEffect(() => {
    setExpected(store.get().name);
    return store.subscribe((h) => setExpected(h.name));
  }, []);

  const failed =
    s.screen.backgroundColor !== t.colors.bg
      ? 'screen.backgroundColor !== theme.colors.bg'
      : expected !== null && name !== expected
        ? `theme is ${name}, store says ${expected}`
        : null;

  return (
    <View style={s.screen}>
      <Text style={s.title}>theme-switch</Text>
      <Text style={s.text}>theme: {name}</Text>
      <Text style={s.text}>system scheme: {scheme}</Text>
      <Text style={s.text}>following system: {name === scheme ? 'yes' : 'no'}</Text>
      <View style={s.row}>
        {names.map((n) => (
          // Call store.set only in event handlers (not during render).
          <Pressable key={n} style={s.button} onPress={() => store.set(n)}>
            <Text style={s.label}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.text} testID="result">
        {expected === null ? 'PENDING' : failed === null ? 'PASS' : `FAIL: ${failed}`}
      </Text>
    </View>
  );
}
