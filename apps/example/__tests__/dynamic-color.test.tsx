import { render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { ThemeProvider } from 'stylo-native';
import DynamicColorScreen from '../app/dynamic-color';
import { store } from '../src/theme';

// jest.config.js runs this file under both the iOS preset and the Android preset. The screen picks tokens by Platform.OS, so branch on the same value here too.
test(`dynamic-color screen (${Platform.OS}): the platform token is in the sheet untouched`, async () => {
  await render(
    <ThemeProvider store={store}>
      <DynamicColorScreen />
    </ThemeProvider>,
  );
  expect(await screen.findByText('PASS')).toBeTruthy();
  expect(screen.getByText(`platform: ${Platform.OS}`)).toBeTruthy();

  // iOS: DynamicColorIOS token ({ dynamic: { light, dark } }). Android: PlatformColor token ({ resource_paths: [...] }).
  const token = Platform.OS === 'ios' ? /"dynamic"/ : /"resource_paths"/;
  expect(screen.getByText(/^surface token: /)).toHaveTextContent(token);
  expect(screen.getByText(/^label token: /)).toHaveTextContent(token);
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');
});
