import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from 'stylo-native';
import UserThemeScreen from '../app/user-theme';
import { store } from '../src/theme';

// Reset store state to initial (light) so it doesn't leak between tests.
// RNTL's automatic cleanup runs first, after the Provider is already unmounted, so skip calling it when already light (avoids the W19 zero-subscriber warning).
afterEach(async () => {
  if (store.get().name !== 'light') await act(() => store.set('light'));
});

test('user-theme screen: createTheme applies a user accent, re-creating with the same name works, release returns to light', async () => {
  await render(
    <ThemeProvider store={store}>
      <UserThemeScreen />
    </ThemeProvider>,
  );
  expect(await screen.findByText('PASS')).toBeTruthy();
  expect(screen.getByText('theme: light')).toBeTruthy();

  // createTheme is called from the handler and applied globally via store.set(handle). Both the global card and the scoped card show the user accent.
  await fireEvent.press(screen.getByText('#ff3b30'));
  expect(await screen.findByText('theme: user-1')).toBeTruthy();
  expect(screen.getAllByText('accent: #ff3b30')).toHaveLength(2);
  expect(store.get().name).toBe('user-1');
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');

  // Re-creating with the same name: the existing handle is released first, so no dev throw (W24).
  await fireEvent.press(screen.getByText('#34c759'));
  expect(await screen.findAllByText('accent: #34c759')).toHaveLength(2);
  expect(store.get().name).toBe('user-1');
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');

  // The initial theme cannot be released: returns false and emits dev message (W4).
  const error = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    await fireEvent.press(screen.getByText('release initial'));
    expect(await screen.findByText('releaseTheme(initial): false')).toBeTruthy();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('the initial theme cannot be released'));
  } finally {
    error.mockRestore();
  }
  expect(store.get().name).toBe('user-1');
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');

  // reset: switch to light then release. handle.released === true.
  await fireEvent.press(screen.getByText('reset'));
  expect(await screen.findByText('theme: light')).toBeTruthy();
  expect(screen.getByText('last release: true')).toBeTruthy();
  expect(store.get().name).toBe('light');
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');
});
