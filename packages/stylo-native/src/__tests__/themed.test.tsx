import React, { StrictMode } from 'react';
import { StyleSheet, View } from 'react-native';
import { render, act } from '@testing-library/react-native';
import { createStyleSheet, defineThemes, useStyles, ThemeProvider } from '../index';
import { __resetForTests, resolveStyles } from '../core/index';
import { light, dark } from './theme';

beforeEach(() => __resetForTests());

const makeSheet = () =>
  createStyleSheet((t) => ({
    card: { backgroundColor: t.colors.bg, padding: t.space.md },
    row: { flexDirection: 'row' },
    shadow: { shadowOffset: { width: 0, height: 1 } },
    transform: { transform: [{ scale: 1 }] },
  }));

describe('themed sheet', () => {
  test('lazy build, idempotent (StrictMode double call), preserves key order, dev container frozen', async () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    const styles = makeSheet();
    const factorySpy = jest.spyOn(styles, 'factory');
    const seen: object[] = [];
    function Card() {
      const s = useStyles(styles);
      seen.push(s);
      return <View style={s.card} />;
    }
    await render(
      <StrictMode>
        <Card />
        <Card />
      </StrictMode>,
    );
    expect(seen.length).toBeGreaterThanOrEqual(2);
    for (const s of seen) expect(s).toBe(seen[0]);
    expect(factorySpy).toHaveBeenCalledTimes(1); // build only once on first selection
    expect(Object.keys(seen[0])).toEqual(['card', 'row', 'shadow', 'transform']);
    expect(Object.isFrozen(seen[0])).toBe(true);
    expect(resolveStyles(styles, handles.light)).toBe(seen[0]);
  });

  test('sheet identity swaps on theme switch (StyleSheet.create once per theme, same key order) + same object when reverting', async () => {
    const { handles, store } = defineThemes({ light, dark }, 'light');
    const styles = makeSheet();
    const seen: Array<Record<string, unknown>> = [];
    function Card() {
      const s = useStyles(styles) as unknown as Record<string, unknown>;
      seen.push(s);
      return <View style={s.card as never} />;
    }
    const spy = jest.spyOn(StyleSheet, 'create');
    await render(
      <ThemeProvider store={store}>
        <Card />
      </ThemeProvider>,
    );
    const sLight = seen[seen.length - 1];
    expect(spy).toHaveBeenCalledTimes(1);
    expect(Object.keys(spy.mock.calls[0][0])).toEqual(['card', 'row', 'shadow', 'transform']); // all plain keys once
    await act(async () => store.set('dark'));
    const sDark = seen[seen.length - 1];
    expect(spy).toHaveBeenCalledTimes(2);
    expect(Object.keys(spy.mock.calls[1][0])).toEqual(['card', 'row', 'shadow', 'transform']);
    spy.mockRestore();
    expect(sDark).not.toBe(sLight);
    expect(sDark.card).not.toBe(sLight.card);
    expect(Object.keys(sDark)).toEqual(Object.keys(sLight)); // same key order across themes
    await act(async () => store.set(handles.light));
    expect(seen[seen.length - 1]).toBe(sLight);
    await act(async () => store.set('dark'));
    expect(seen[seen.length - 1]).toBe(sDark);
  });

  test('selecting a different theme first builds only that theme (no upfront initial build)', () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    const styles = makeSheet();
    const factorySpy = jest.spyOn(styles, 'factory');
    resolveStyles(styles, handles.dark);
    expect(factorySpy).toHaveBeenCalledTimes(1);
    expect(factorySpy.mock.calls[0][0]).toBe(dark);
    resolveStyles(styles, handles.light);
    expect(factorySpy).toHaveBeenCalledTimes(2);
    expect(factorySpy.mock.calls[1][0]).toBe(light);
  });

  test('escape hatch functions pass through as-is (uncached), results frozen in dev', () => {
    const styles = createStyleSheet((t) => ({
      swatch: (color?: string) => ({ backgroundColor: color ?? t.colors.accent, width: 24 }),
    }));
    const { handles } = defineThemes({ light, dark }, 'light');
    const s = resolveStyles(styles, handles.light);
    const a = s.swatch('red');
    const b = s.swatch('red');
    expect(a).not.toBe(b);
    expect(a).toEqual({ backgroundColor: 'red', width: 24 });
    expect(Object.isFrozen(a)).toBe(true);
  });
});
