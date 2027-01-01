import { Text, View } from 'react-native';
import { createStyleSheet, useStyles } from 'stylo-native';

const cardColor = '#f2f2f2';

// Static sheet: returns the same object as StyleSheet.create. You can read styles.card directly without a hook.
const styles = createStyleSheet({
  screen: { flex: 1, padding: 16, gap: 12 },
  title: { fontSize: 20, fontWeight: '600' },
  card: { backgroundColor: cardColor, borderRadius: 12, padding: 12 },
  text: { fontSize: 14 },
});

export default function StaticScreen() {
  // Passing a static sheet to useStyles returns the same object as-is without reading Context.
  const s = useStyles(styles);

  const failed =
    s !== styles
      ? 'useStyles(styles) !== styles'
      : s.card.backgroundColor !== cardColor
        ? 'card.backgroundColor !== declared value'
        : null;

  return (
    <View style={s.screen}>
      <Text style={s.title}>static</Text>
      <View style={s.card}>
        <Text style={s.text}>createStyleSheet(object) — read styles.card directly, no hook needed</Text>
      </View>
      <Text testID="result">{failed === null ? 'PASS' : `FAIL: ${failed}`}</Text>
    </View>
  );
}
