import { Component, useEffect, useState, type ContextType } from 'react';
import { Pressable, Text, View } from 'react-native';
import { createStyleSheet, ThemeContext, useStyles } from 'stylo-native';
import { resolveStyles } from 'stylo-native/core';
import { store } from '../src/theme';

const styles = createStyleSheet((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg, padding: t.space.lg, gap: t.space.md },
  title: { color: t.colors.text, fontSize: 20, fontWeight: '600' },
  text: { color: t.colors.text, fontSize: 14 },
  row: { flexDirection: 'row', gap: t.space.sm },
  card: { backgroundColor: t.colors.card, borderRadius: t.radius.md, padding: t.space.md, gap: t.space.xs },
  button: { backgroundColor: t.colors.accent, borderRadius: t.radius.sm, padding: t.space.sm, alignItems: 'center' },
  label: { color: t.colors.bg, fontSize: 14, fontWeight: '600' },
}));

const names = ['light', 'dark'] as const;

// Class components can't use hooks, so they receive ThemeContext via contextType and use resolveStyles to pick the sheet from the same cache as useStyles.
class LegacyCard extends Component<{ expected: string | null }> {
  static contextType = ThemeContext;

  render() {
    // this.context is declared as unknown, so narrow it to contextType's value type (a `declare context: …` field is rejected by babel-preset-expo).
    // Without a Provider, context is null — fall back to initial.
    const h = (this.context as ContextType<typeof ThemeContext>) ?? store.initial;
    const s = resolveStyles(styles, h);
    const { expected } = this.props;
    const failed =
      s.card.backgroundColor !== h.theme.colors.card
        ? 'card.backgroundColor !== theme.colors.card'
        : expected !== null && h.name !== expected
          ? `context theme is ${h.name}, store says ${expected}`
          : null;
    return (
      <View style={s.card}>
        <Text style={s.text}>class LegacyCard — static contextType = ThemeContext, resolveStyles(styles, this.context)</Text>
        <Text style={s.text}>context theme: {h.name}</Text>
        <Text style={s.text} testID="result">
          {expected === null ? 'PENDING' : failed === null ? 'PASS' : `FAIL: ${failed}`}
        </Text>
      </View>
    );
  }
}

export default function ClassComponentScreen() {
  const s = useStyles(styles);
  // The last theme name the store announced = expected value. The handle the class component received via this.context = actual value.
  const [expected, setExpected] = useState<string | null>(null);
  useEffect(() => {
    setExpected(store.get().name);
    return store.subscribe((h) => setExpected(h.name));
  }, []);

  return (
    <View style={s.screen}>
      <Text style={s.title}>class-component</Text>
      <LegacyCard expected={expected} />
      <View style={s.row}>
        {names.map((n) => (
          <Pressable key={n} style={s.button} onPress={() => store.set(n)}>
            <Text style={s.label}>{n}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
