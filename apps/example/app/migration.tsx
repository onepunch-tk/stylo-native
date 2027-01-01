import { createContext, useContext, useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { createStyleSheet, useStyles, useTheme } from 'stylo-native';
import { handles, light, type AppTheme } from '../src/theme';

// before: the pattern where the app reads its own custom theme Context and recreates StyleSheet.create per theme with useMemo.
const AppThemeContext = createContext<AppTheme>(light);
const makeBefore = (t: AppTheme) =>
  StyleSheet.create({
    card: { backgroundColor: t.colors.card, borderRadius: t.radius.md, padding: t.space.md, gap: t.space.xs },
    text: { color: t.colors.text, fontSize: 14 },
  });

// after: wrap the same object in a factory and pass it to createStyleSheet, then select it in the component with useStyles. Built once per theme and cached.
const after = createStyleSheet((t) => ({
  card: { backgroundColor: t.colors.card, borderRadius: t.radius.md, padding: t.space.md, gap: t.space.xs },
  text: { color: t.colors.text, fontSize: 14 },
}));

const styles = createStyleSheet((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg, padding: t.space.lg, gap: t.space.md },
  title: { color: t.colors.text, fontSize: 20, fontWeight: '600' },
  text: { color: t.colors.text, fontSize: 14 },
  row: { flexDirection: 'row', gap: t.space.sm },
  half: { flex: 1 },
  code: { color: t.colors.muted, fontSize: 12, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
}));

const beforeCode = `const t = useContext(AppThemeContext);
const s = useMemo(() => StyleSheet.create({ card: { backgroundColor: t.colors.card } }), [t]);`;
const afterCode = `const styles = createStyleSheet((t) => ({ card: { backgroundColor: t.colors.card } }));
const s = useStyles(styles);`;

function Comparison() {
  const s = useStyles(styles);
  const t = useContext(AppThemeContext);
  const before = useMemo(() => makeBefore(t), [t]);
  const a = useStyles(after);
  const name = t === handles.light.theme ? 'light' : t === handles.dark.theme ? 'dark' : '?';

  const failed = before.card.backgroundColor !== a.card.backgroundColor ? 'before.card.backgroundColor !== after.card.backgroundColor' : null;

  return (
    <View style={s.screen}>
      <Text style={s.title}>migration</Text>
      <Text style={s.text}>theme: {name}</Text>
      <View style={s.row}>
        <View style={[s.half, before.card]}>
          <Text style={before.text}>before</Text>
          <Text style={before.text}>StyleSheet.create + useContext + useMemo</Text>
        </View>
        <View style={[s.half, a.card]}>
          <Text style={a.text}>after</Text>
          <Text style={a.text}>createStyleSheet(factory) + useStyles</Text>
        </View>
      </View>
      <Text style={s.code}>{beforeCode}</Text>
      <Text style={s.code}>{afterCode}</Text>
      <Text style={s.text} testID="result">
        {failed === null ? 'PASS' : `FAIL: ${failed}`}
      </Text>
    </View>
  );
}

export default function MigrationScreen() {
  // During migration, fill the old Context with stylo's current theme so both patterns receive the same input.
  const t = useTheme();
  return (
    <AppThemeContext.Provider value={t}>
      <Comparison />
    </AppThemeContext.Provider>
  );
}
