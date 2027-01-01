import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { createStyleSheet, useStyles, useTheme, variants } from 'stylo-native';

// variants: enum axes (tone, size) + boolean axis (disabled). One entry per combination is created on first use and cached.
const styles = createStyleSheet((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg, padding: t.space.lg, gap: t.space.md },
  title: { color: t.colors.text, fontSize: 20, fontWeight: '600' },
  text: { color: t.colors.text, fontSize: 14 },
  row: { flexDirection: 'row', gap: t.space.sm, alignItems: 'center' },
  chip: { borderWidth: 1, borderColor: t.colors.border, borderRadius: t.radius.sm, padding: t.space.xs },
  chipOn: { borderColor: t.colors.accent },
  button: variants({
    base: { borderRadius: t.radius.sm, alignItems: 'center' },
    axes: {
      tone: {
        primary: { backgroundColor: t.colors.accent },
        secondary: { backgroundColor: t.colors.card },
      },
      size: {
        sm: { paddingVertical: t.space.xs, paddingHorizontal: t.space.sm },
        md: { paddingVertical: t.space.sm, paddingHorizontal: t.space.md },
      },
      disabled: { true: { opacity: 0.4 } },
    },
    defaults: { tone: 'primary' },
  }),
}));

// Expose only declared values in the UI (undeclared values are subject to dev warning W15).
const tones = ['primary', 'secondary'] as const;
const sizes = ['sm', 'md'] as const;
type Tone = (typeof tones)[number];
type Size = (typeof sizes)[number];

export default function VariantsScreen() {
  const s = useStyles(styles);
  const t = useTheme();
  const [tone, setTone] = useState<Tone>('primary');
  const [size, setSize] = useState<Size>('sm');
  const [disabled, setDisabled] = useState(false);
  const button = s.button({ tone, size, disabled });

  const expected = {
    backgroundColor: tone === 'primary' ? t.colors.accent : t.colors.card,
    paddingVertical: size === 'sm' ? t.space.xs : t.space.sm,
    opacity: disabled ? 0.4 : undefined,
  };
  const failed =
    button.backgroundColor !== expected.backgroundColor
      ? `backgroundColor (tone=${tone})`
      : button.paddingVertical !== expected.paddingVertical
        ? `paddingVertical (size=${size})`
        : button.opacity !== expected.opacity
          ? `opacity (disabled=${String(disabled)})`
          : s.button() !== s.button({ tone: 'primary', size: 'sm', disabled: false })
            ? 's.button() !== defaults combination'
            : null;

  return (
    <View style={s.screen}>
      <Text style={s.title}>variants</Text>
      <View style={s.row}>
        <Text style={s.text}>tone</Text>
        {tones.map((v) => (
          <Pressable key={v} style={[s.chip, v === tone && s.chipOn]} onPress={() => setTone(v)}>
            <Text style={s.text}>{v}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.row}>
        <Text style={s.text}>size</Text>
        {sizes.map((v) => (
          <Pressable key={v} style={[s.chip, v === size && s.chipOn]} onPress={() => setSize(v)}>
            <Text style={s.text}>{v}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.row}>
        <Pressable style={[s.chip, disabled && s.chipOn]} onPress={() => setDisabled((d) => !d)}>
          <Text style={s.text}>disabled</Text>
        </Pressable>
      </View>
      <View style={button}>
        <Text style={s.text}>
          s.button({'{'} tone: {tone}, size: {size}, disabled: {String(disabled)} {'}'})
        </Text>
      </View>
      <Text style={s.text} testID="result">
        {failed === null ? 'PASS' : `FAIL: ${failed}`}
      </Text>
    </View>
  );
}
