import { act, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from 'stylo-native';
import MigrationScreen from '../app/migration';
import { store } from '../src/theme';

afterEach(async () => {
  if (store.get().name !== 'light') await act(() => store.set('light'));
});

test('migration screen: StyleSheet.create + useContext + useMemo and createStyleSheet + useStyles give the same values', async () => {
  await render(
    <ThemeProvider store={store}>
      <MigrationScreen />
    </ThemeProvider>,
  );
  expect(await screen.findByText('PASS')).toBeTruthy();
  expect(screen.getByText('before')).toBeTruthy();
  expect(screen.getByText('after')).toBeTruthy();

  // Even when the theme changes, both patterns receive the same input and produce the same values.
  await act(() => store.set('dark'));
  expect(await screen.findByText('theme: dark')).toBeTruthy();
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');

  // Reset while the Provider is still mounted (store.set after unmount triggers W19).
  await act(() => store.set('light'));
  expect(await screen.findByText('theme: light')).toBeTruthy();
});
