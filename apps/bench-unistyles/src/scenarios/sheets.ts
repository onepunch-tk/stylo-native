// Shared Unistyles sheet for scenarios (same keys·values as makeStyles in baseline/sheets.tsx; theme-dependent keys are card/text/title)
import { StyleSheet } from 'react-native-unistyles';

export const su = StyleSheet.create((theme) => ({
  row: { flexDirection: 'row', alignItems: 'center', height: 20 },
  pad: { paddingHorizontal: 8, paddingVertical: 2 },
  bold: { fontWeight: '700' },
  card: { backgroundColor: theme.colors.card, borderRadius: theme.radius.sm },
  text: { color: theme.colors.fg, fontSize: 12 },
  title: { color: theme.colors.accent, fontSize: 12, marginLeft: theme.space.sm },
}));
