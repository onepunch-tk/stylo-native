import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from 'stylo-native';
import ThemeSwitchScreen from '../app/theme-switch';
import { store } from '../src/theme';

// Reset store state to initial (light) so it doesn't leak between tests.
// RNTL's automatic cleanup runs first, after the Provider is already unmounted, so skip calling it when already light (avoids the W19 zero-subscriber warning).
afterEach(async () => {
  if (store.get().name !== 'light') await act(() => store.set('light'));
});

test('theme-switch screen: store.set switches the theme and the self-check still passes', async () => {
  await render(
    <ThemeProvider store={store}>
      <ThemeSwitchScreen />
    </ThemeProvider>,
  );
  expect(await screen.findByText('PASS')).toBeTruthy();
  expect(screen.getByText('theme: light')).toBeTruthy();

  await act(() => store.set('dark'));
  expect(await screen.findByText('theme: dark')).toBeTruthy();
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');

  await fireEvent.press(screen.getByText('light'));
  expect(await screen.findByText('theme: light')).toBeTruthy();
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');
});
