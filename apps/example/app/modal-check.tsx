import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View, type ColorValue } from 'react-native';
import { createStyleSheet, useStyles, useTheme } from 'stylo-native';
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

// Themed consumer inside the modal. Report the card background color used in rendering up to the parent so the parent can compare it with its own theme value.
function ModalCard({ onRendered }: { onRendered: (bg: ColorValue | undefined) => void }) {
  const s = useStyles(styles);
  const bg = s.card.backgroundColor;
  useEffect(() => {
    onRendered(bg);
  }, [bg, onRendered]);
  return (
    <View style={s.card}>
      <Text style={s.text}>useStyles consumer inside Modal</Text>
      <Text style={s.text}>modal card: {String(bg)}</Text>
    </View>
  );
}

export default function ModalCheckScreen() {
  const s = useStyles(styles);
  const t = useTheme();
  const [visible, setVisible] = useState(false);
  // Card background color most recently rendered by the consumer inside the modal. While the modal is open, it must match this screen's theme value.
  const [reported, setReported] = useState<ColorValue | undefined>(undefined);

  const failed =
    s.screen.backgroundColor !== t.colors.bg
      ? 'screen.backgroundColor !== theme.colors.bg'
      : visible && reported !== undefined && reported !== t.colors.card
        ? `modal consumer is stale: card ${String(reported)}, theme.colors.card ${t.colors.card}`
        : null;
  const result = reported === undefined ? 'PENDING' : failed === null ? 'PASS' : `FAIL: ${failed}`;

  return (
    <View style={s.screen}>
      <Text style={s.title}>modal-check</Text>
      <Text style={s.text}>open the modal, then switch the theme from inside it</Text>
      <Pressable style={s.button} onPress={() => setVisible(true)}>
        <Text style={s.label}>open modal</Text>
      </Pressable>
      <Text style={s.text}>reported: {reported === undefined ? '-' : String(reported)}</Text>
      <Text style={s.text} testID="result">
        {result}
      </Text>
      <Modal visible={visible} animationType="slide" onRequestClose={() => setVisible(false)}>
        <View style={s.screen}>
          <Text style={s.title}>modal</Text>
          <ModalCard onRendered={setReported} />
          <View style={s.row}>
            {names.map((n) => (
              <Pressable key={n} style={s.button} onPress={() => store.set(n)}>
                <Text style={s.label}>{n}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable style={s.button} onPress={() => setVisible(false)}>
            <Text style={s.label}>close</Text>
          </Pressable>
          <Text style={s.text}>result: {result}</Text>
        </View>
      </Modal>
    </View>
  );
}
