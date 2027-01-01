import { DynamicColorIOS, Platform, PlatformColor, Text, View, type ColorValue } from 'react-native';
import { createStyleSheet, useStyles } from 'stylo-native';

// Platform-specific color tokens. Pre-building values like Platform.select({ ios: DynamicColorIOS(...), ... }) evaluates every branch,
// but DynamicColorIOS throws on Android and doesn't exist on web (react-native-web), so only create the token for the current platform.
const surface: ColorValue =
  Platform.OS === 'ios'
    ? DynamicColorIOS({ light: '#f2f2f2', dark: '#1e1e1e' })
    : Platform.OS === 'android'
      ? PlatformColor('?android:attr/colorBackground')
      : '#f2f2f2';
const label: ColorValue =
  Platform.OS === 'ios'
    ? DynamicColorIOS({ light: '#111111', dark: '#eeeeee' })
    : Platform.OS === 'android'
      ? PlatformColor('?android:attr/textColorPrimary')
      : '#111111';

// Static sheet: tokens pass through as-is. On iOS, colors follow system scheme changes without a JS re-render.
const styles = createStyleSheet({
  screen: { flex: 1, padding: 16, gap: 12 },
  title: { fontSize: 20, fontWeight: '600' },
  surface: { backgroundColor: surface, borderRadius: 12, padding: 12 },
  label: { color: label, fontSize: 14 },
  text: { fontSize: 14 },
  note: { fontSize: 13, opacity: 0.6 },
});

export default function DynamicColorScreen() {
  const s = useStyles(styles);

  const failed =
    s.surface.backgroundColor !== surface
      ? 'surface.backgroundColor is not the declared token (identity)'
      : s.label.color !== label
        ? 'label.color is not the declared token (identity)'
        : null;

  return (
    <View style={s.screen}>
      <Text style={s.title}>dynamic-color</Text>
      <View style={s.surface}>
        <Text style={s.label}>surface and label colors are platform tokens passed through a static sheet</Text>
      </View>
      <Text style={s.text}>platform: {Platform.OS}</Text>
      <Text style={s.text}>surface token: {JSON.stringify(surface)}</Text>
      <Text style={s.text}>label token: {JSON.stringify(label)}</Text>
      <Text style={s.note}>
        Manual check (iOS): switch the system appearance — the surface and label colors should follow without a JS re-render.
        This is not verified automatically.
      </Text>
      <Text style={s.note}>Verified for iOS colors only. Android PlatformColor live update and behavior on Text are not verified.</Text>
      <Text style={s.text} testID="result">
        {failed === null ? 'PASS' : `FAIL: ${failed}`}
      </Text>
    </View>
  );
}
