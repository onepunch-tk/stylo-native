import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Appearance } from 'react-native';
import { ThemeProvider } from 'stylo-native';
import { store } from '../src/theme';

export default function RootLayout() {
  useEffect(() => {
    // Both the initial sync and listener registration happen inside the effect — calling store.set during render is forbidden.
    store.set(Appearance.getColorScheme() === 'dark' ? 'dark' : 'light');
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      store.set(colorScheme === 'dark' ? 'dark' : 'light');
    });
    return () => sub.remove();
  }, []);
  return (
    <ThemeProvider store={store}>
      <Stack />
    </ThemeProvider>
  );
}
