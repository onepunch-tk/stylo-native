import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from 'stylo-native';
import ClassComponentScreen from '../app/class-component';
import { store } from '../src/theme';

afterEach(async () => {
  if (store.get().name !== 'light') await act(() => store.set('light'));
});

test('class-component screen: contextType + resolveStyles follows store.set', async () => {
  await render(
    <ThemeProvider store={store}>
      <ClassComponentScreen />
    </ThemeProvider>,
  );
  expect(await screen.findByText('PASS')).toBeTruthy();
  expect(screen.getByText('context theme: light')).toBeTruthy();

  // When the Provider changes the Context value, the class component also receives the new handle via this.context and re-renders.
  await act(() => store.set('dark'));
  expect(await screen.findByText('context theme: dark')).toBeTruthy();
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');

  await fireEvent.press(screen.getByText('light'));
  expect(await screen.findByText('context theme: light')).toBeTruthy();
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');
});
