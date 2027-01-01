import React from 'react';
import { View } from 'react-native';
import { render, act } from '@testing-library/react-native';
import { createStyleSheet, defineThemes, createTheme, releaseTheme, useStyles, ThemeProvider } from '../index';
import { __resetForTests, resolveStyles, prewarm } from '../core/index';
import { G } from '../core/global';
import { unwrap } from '../core/dev';
import { light, dark } from './theme';

beforeEach(() => __resetForTests());
const silence = () => jest.spyOn(console, 'error').mockImplementation(() => {});

describe('createTheme / releaseTheme', () => {
  test('index LIFO reuse: released index is given to next createTheme and slots.length is bounded by concurrent live count', () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    expect(handles.light.i).toBe(0);
    expect(handles.dark.i).toBe(1);
    const a = createTheme({ ...light, colors: { ...light.colors, accent: 'red' } });
    const b = createTheme({ ...light, colors: { ...light.colors, accent: 'blue' } });
    expect([a.i, b.i]).toEqual([2, 3]);
    const styles = createStyleSheet((t) => ({ x: { backgroundColor: t.colors.accent } }));
    resolveStyles(styles, a);
    resolveStyles(styles, b);
    expect(unwrap(styles).slots.length).toBe(4);
    expect(releaseTheme(a)).toBe(true);
    expect(a.released).toBe(true);
    expect(unwrap(styles).slots[2]).toBeUndefined(); // clears the slot
    expect(G.freeIndices).toEqual([2]);
    const c = createTheme({ ...light, colors: { ...light.colors, accent: 'green' } });
    expect(c.i).toBe(2); // LIFO reuse
    expect(G.freeIndices).toEqual([]);
    expect(resolveStyles(styles, c).x).toEqual({ backgroundColor: 'green' });
    expect(unwrap(styles).slots.length).toBe(4);
    expect(releaseTheme(a)).toBe(false); // already released
  });

  test('rendering released handle = detached build (not cached, rebuilds every call) + one W3 dev error', () => {
    const spy = silence();
    defineThemes({ light, dark }, 'light');
    const a = createTheme({ ...light });
    const styles = createStyleSheet((t) => ({ x: { backgroundColor: t.colors.bg } }));
    const before = resolveStyles(styles, a);
    releaseTheme(a);
    const b = createTheme({ ...dark }); // reassigns the same index
    expect(b.i).toBe(a.i);
    const sB = resolveStyles(styles, b);
    expect(sB.x).toEqual({ backgroundColor: '#000' });
    const s1 = resolveStyles(styles, a);
    const s2 = resolveStyles(styles, a);
    expect(s1).not.toBe(before);
    expect(s1).not.toBe(s2); // detached: rebuilds on every call
    expect(s1.x).toEqual({ backgroundColor: '#fff' }); // same old theme (correct value)
    expect(resolveStyles(styles, b)).toBe(sB); // no cache pollution
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0][0]).toMatch(/was released but is still selected/);
    spy.mockRestore();
  });

  test('releaseTheme(initial) / releaseTheme(current) → false + dev error, no automatic switch', () => {
    const spy = silence();
    const { handles, store } = defineThemes({ light, dark }, 'light');
    expect(releaseTheme(handles.light)).toBe(false);
    expect(spy.mock.calls[0][0]).toMatch(/initial theme cannot be released/);
    store.set('dark');
    expect(releaseTheme(handles.dark)).toBe(false);
    expect(spy.mock.calls[1][0]).toMatch(/"dark" is the current theme/);
    expect(store.get()).toBe(handles.dark);
    expect(handles.dark.released).toBe(false);
    store.set('light');
    expect(releaseTheme(handles.dark)).toBe(true);
    expect(store.get()).toBe(handles.light);
    spy.mockRestore();
  });

  test('store.set(released handle) is ignored (W6), name removed from _names and can be reused', () => {
    const spy = silence();
    const { store } = defineThemes({ light, dark }, 'light');
    const a = createTheme({ ...light }, 'custom');
    expect(releaseTheme(a)).toBe(true);
    store.set(a);
    expect(store.get().name).toBe('light');
    expect(spy).toHaveBeenCalledTimes(1);
    const a2 = createTheme({ ...light }, 'custom'); // not a duplicate name (released)
    expect(a2.i).toBe(a.i);
    spy.mockRestore();
  });

  test('definitions are WeakRef elements and releaseTheme/prewarm sweep dead refs', () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    const keep = createStyleSheet(() => ({ x: { width: 1 } }));
    // simulates an already collected ref (sweep must be accurate regardless of GC timing)
    G.definitions.push({ deref: () => undefined } as unknown as WeakRef<never>);
    G.definitions.push({ deref: () => undefined } as unknown as WeakRef<never>);
    expect(G.definitions.length).toBe(3);
    prewarm(handles.dark);
    expect(G.definitions.length).toBe(1);
    expect(G.definitions[0].deref()).toBe(unwrap(keep));
    G.definitions.push({ deref: () => undefined } as unknown as WeakRef<never>);
    const t = createTheme({ ...light });
    releaseTheme(t);
    expect(G.definitions.length).toBe(1);
  });

  test('sweep every 64th push (policy value)', () => {
    defineThemes({ light, dark }, 'light');
    G.definitions.push({ deref: () => undefined } as unknown as WeakRef<never>);
    const defs = [];
    for (let i = 0; i < 63; i++) defs.push(createStyleSheet(() => ({ x: { width: i } })));
    expect(G.definitions.length).toBe(64);
    defs.push(createStyleSheet(() => ({ x: { width: 99 } })));
    expect(G.definitions.length).toBe(64); // removes 1 dead ref
    expect(G.pushesSinceSweep).toBe(0);
  });

  const hasGc = typeof (globalThis as { gc?: () => void }).gc === 'function';
  (hasGc ? test : test.skip)('sweep removes defs that were dropped after actual GC (requires --expose-gc)', async () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    (() => {
      createStyleSheet(() => ({ x: { width: 1 } }));
    })();
    await new Promise<void>((r) => setTimeout(() => r(), 0));
    (globalThis as { gc?: () => void }).gc!();
    await new Promise<void>((r) => setTimeout(() => r(), 0));
    prewarm(handles.dark);
    expect(G.definitions.length).toBe(0);
  });

  test('Provider + dynamic theme switch then release (dynamic theme idiom)', async () => {
    const spy = silence();
    const { handles, store } = defineThemes({ light, dark }, 'light');
    const styles = createStyleSheet((t) => ({ x: { backgroundColor: t.colors.accent } }));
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
    const custom = createTheme({ ...handles.light.theme, colors: { ...handles.light.theme.colors, accent: 'hotpink' } });
    await act(async () => store.set(custom));
    expect(seen[seen.length - 1].x).toEqual({ backgroundColor: 'hotpink' });
    expect(releaseTheme(custom)).toBe(false); // current
    await act(async () => store.set(handles.light));
    expect(releaseTheme(custom)).toBe(true);
    expect(seen[seen.length - 1]).toBe(seen[0]); // reverting gives the same sheet
    spy.mockRestore();
  });
});
