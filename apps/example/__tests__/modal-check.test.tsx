import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from 'stylo-native';
import ModalCheckScreen from '../app/modal-check';
import { store } from '../src/theme';

afterEach(async () => {
  if (store.get().name !== 'light') await act(() => store.set('light'));
});

// The jest preset's Modal mock renders children whenever visible is not false, so consumers inside the modal can be queried directly.
test('modal-check screen: a useStyles consumer inside Modal follows store.set while the modal is open', async () => {
  await render(
    <ThemeProvider store={store}>
      <ModalCheckScreen />
    </ThemeProvider>,
  );
  expect(await screen.findByText('PENDING')).toBeTruthy();
  expect(screen.queryByText('modal card: #f2f2f2')).toBeNull();

  await fireEvent.press(screen.getByText('open modal'));
  expect(await screen.findByText('modal card: #f2f2f2')).toBeTruthy();
  expect(await screen.findByText('PASS')).toBeTruthy();

  // Switch while the modal is open: the consumer inside the modal must update to the new theme's card color.
  await act(() => store.set('dark'));
  expect(await screen.findByText('modal card: #1e1e1e')).toBeTruthy();
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');

  // Switch back using the button inside the modal.
  await fireEvent.press(screen.getByText('light'));
  expect(await screen.findByText('modal card: #f2f2f2')).toBeTruthy();
  expect(screen.getByTestId('result')).toHaveTextContent('PASS');

  await fireEvent.press(screen.getByText('close'));
  expect(await screen.findByText('PASS')).toBeTruthy();
  expect(screen.queryByText('close')).toBeNull();
});
