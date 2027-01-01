import React from 'react';
import { View, Text } from 'react-native';
import { render, act } from '@testing-library/react-native';
import { createStyleSheet, defineThemes, useStyles, useTheme, ThemeProvider, ThemeContext } from '../index';
import { __resetForTests, resolveStyles } from '../core/index';
import { light, dark } from './theme';

beforeEach(() => __resetForTests());

const sheet = () => createStyleSheet((t) => ({ x: { backgroundColor: t.colors.bg } }));

describe('ThemeProvider bridge', () => {
  test('root store Provider: store.set → consumer re-render, store.set before subscribe is also reflected as initial value', async () => {
    const { store } = defineThemes({ light, dark }, 'light');
    store.set('dark'); // before Provider mount
    const styles = sheet();
    const seen: Array<{ x: object }> = [];
    function C() {
      const s = useStyles(styles);
      seen.push(s);
      return <View style={s.x} />;
    }
    await render(
      <ThemeProvider store={store}>
        <C />
      </ThemeProvider>,
    );
    expect(seen[seen.length - 1].x).toEqual({ backgroundColor: '#000' });
    await act(async () => store.set('light'));
    expect(seen[seen.length - 1].x).toEqual({ backgroundColor: '#fff' });
  });

  test('no-Provider fallback = store.initial (does not read mutable _current), no warnings', async () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { store } = defineThemes({ light, dark }, 'light');
    store.set('dark');
    const styles = sheet();
    let got: { x: object } | undefined;
    function C() {
      got = useStyles(styles);
      return <View style={got.x} />;
    }
    await render(<C />);
    expect(got!.x).toEqual({ backgroundColor: '#fff' });
    expect(err).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    err.mockRestore();
    warn.mockRestore();
  });

  test('scoped theme prop: fixed handle, unaffected by store.set; nested no-prop Provider inherits from parent', async () => {
    const { handles, store } = defineThemes({ light, dark }, 'light');
    const styles = sheet();
    const got: Record<string, object> = {};
    function C({ id }: { id: string }) {
      const s = useStyles(styles);
      got[id] = s.x;
      return <View style={s.x} />;
    }
    await render(
      <ThemeProvider store={store}>
        <C id="root" />
        <ThemeProvider theme={handles.dark}>
          <C id="scoped" />
          <ThemeProvider>
            <C id="nested" />
          </ThemeProvider>
        </ThemeProvider>
      </ThemeProvider>,
    );
    expect(got.root).toEqual({ backgroundColor: '#fff' });
    expect(got.scoped).toEqual({ backgroundColor: '#000' });
    expect(got.nested).toBe(got.scoped);
    await act(async () => store.set('dark'));
    expect(got.root).toEqual({ backgroundColor: '#000' });
    expect(got.scoped).toBe(got.root); // same slot sheet
  });

  test('useTheme, static passthrough (useStyles(static) → same object, Context untouched), class component + ThemeContext + resolveStyles', async () => {
    const { store } = defineThemes({ light, dark }, 'light');
    const st = createStyleSheet({ row: { flexDirection: 'row' } });
    const themed = sheet();
    let theme: unknown;
    let staticOut: unknown;
    function F() {
      theme = useTheme();
      staticOut = useStyles(st);
      return <Text>f</Text>;
    }
    let classOut: { x: object } | undefined;
    class Legacy extends React.Component {
      static override contextType = ThemeContext;
      override render() {
        const h = this.context as React.ContextType<typeof ThemeContext>;
        classOut = resolveStyles(themed, h ?? store.initial);
        return <View style={classOut.x} />;
      }
    }
    await render(
      <ThemeProvider store={store}>
        <F />
        <Legacy />
      </ThemeProvider>,
    );
    expect(theme).toBe(light);
    expect(staticOut).toBe(st);
    expect(classOut!.x).toEqual({ backgroundColor: '#fff' });
    await act(async () => store.set('dark'));
    expect(theme).toBe(dark);
    expect(classOut!.x).toEqual({ backgroundColor: '#000' });
  });

  test('subscription released on Provider unmount', async () => {
    const { store } = defineThemes({ light, dark }, 'light');
    const r = await render(
      <ThemeProvider store={store}>
        <Text>x</Text>
      </ThemeProvider>,
    );
    const listeners = (store as unknown as { _listeners: Set<unknown> })._listeners;
    expect(listeners.size).toBe(1);
    await act(async () => r.unmount());
    expect(listeners.size).toBe(0);
  });
});
