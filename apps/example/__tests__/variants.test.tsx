import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from 'stylo-native';
import VariantsScreen from '../app/variants';
import { store } from '../src/theme';

test('variants screen: every declared combination matches its expected style', async () => {
  await render(
    <ThemeProvider store={store}>
      <VariantsScreen />
    </ThemeProvider>,
  );
  expect(await screen.findByText('PASS')).toBeTruthy();

  // Toggle the enum axis and boolean axis one at a time to check that each combination maintains its self-verification.
  await fireEvent.press(screen.getByText('secondary'));
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');
  await fireEvent.press(screen.getByText('md'));
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');
  await fireEvent.press(screen.getByText('disabled'));
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');
  await fireEvent.press(screen.getByText('primary'));
  await fireEvent.press(screen.getByText('sm'));
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');
});
