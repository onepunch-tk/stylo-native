/**
 * react-native-web path: every resolved sheet and variant entry is registered as atomic CSS through RNW StyleSheet.create,
 * and in SSR (renderToString) themed/variant classes are present in getStyleElement().
 * SSR constraint: on the server use only <ThemeProvider theme={handle}> (request-scoped) and do not call store.set.
 */
import React from 'react';
import { renderToString } from 'react-dom/server';
import { AppRegistry, StyleSheet, View, Text, Pressable } from 'react-native';
import { createStyleSheet, defineThemes, variants, useStyles, ThemeProvider } from '../../index';
import { __resetForTests, resolveStyles } from '../../core/index';
import { light, dark } from '../theme';

beforeEach(() => __resetForTests());

const cssText = (): string => {
  const sheet = (StyleSheet as unknown as { getSheet(): { textContent: string } }).getSheet();
  return sheet.textContent;
};

describe('react-native-web', () => {
  test('static sheet: same object, passes through StyleSheet.create (atomic registration), dev freeze', () => {
    const input = { row: { flexDirection: 'row' as const, paddingLeft: 17 } };
    const s = createStyleSheet(input);
    expect(s).toBe(input);
    expect(Object.isFrozen(s.row)).toBe(true);
    expect(cssText()).toMatch(/padding-left:17px/);
  });

  test('themed sheet + variant entries register as per-theme atomic CSS and classes are attached in SSR HTML', () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    const styles = createStyleSheet((t) => ({
      card: { backgroundColor: t.colors.bg, paddingTop: 13 },
      title: { color: t.colors.fg },
      button: variants({
        base: { borderRadius: 7 },
        axes: { tone: { primary: { backgroundColor: t.colors.accent }, ghost: {} }, disabled: { true: { opacity: 0.41 } } },
      }),
    }));
    function Card({ disabled }: { disabled?: boolean }) {
      const s = useStyles(styles);
      return (
        <View style={s.card}>
          <Text style={s.title}>hi</Text>
          <Pressable style={s.button({ tone: 'ghost', disabled })} />
        </View>
      );
    }
    const App = ({ theme, disabled }: { theme: 'light' | 'dark'; disabled?: boolean }) => (
      <ThemeProvider theme={handles[theme]}>
        <Card disabled={disabled} />
      </ThemeProvider>
    );
    AppRegistry.registerComponent('App', () => App);
    const htmlLight = renderToString(<App theme="light" />);
    const htmlDark = renderToString(<App theme="dark" disabled />);
    expect(htmlLight).toMatch(/class="[^"]+"/);
    expect(htmlLight).not.toMatch(/style="[^"]*background-color/); // class rather than inline style
    const { getStyleElement } = (
      AppRegistry as unknown as { getApplication(n: string, p: object): { getStyleElement(): React.ReactElement } }
    ).getApplication('App', { initialProps: {} });
    const css = renderToString(getStyleElement());
    expect(css).toMatch(/padding-top:13px/);
    expect(css).toMatch(/background-color:rgba\(255,255,255,1(\.00)?\)/); // light bg
    expect(css).toMatch(/background-color:rgba\(0,0,0,1(\.00)?\)/); // dark bg
    expect(css).toMatch(/border-(top-left-)?radius:7px/); // variant entry (RNW expands shorthand to longhand)
    expect(css).toMatch(/opacity:0\.41/); // dark + disabled entry
    expect(htmlDark).toMatch(/class="[^"]+"/);
    // identity discipline: same (def, theme, index) → same object; re-passing a registered object is harmless
    const sD = resolveStyles(styles, handles.dark);
    expect(sD.button({ tone: 'ghost', disabled: true })).toBe(sD.button({ disabled: true, tone: 'ghost' }));
    expect(Object.isFrozen(sD)).toBe(true); // a frozen container passed through createDOMProps
    expect(Object.isFrozen(sD.card)).toBe(true);
  });

  test('StyleSheet.create gets only plain objects (no arrays, functions, or markers)', () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    const spy = jest.spyOn(StyleSheet, 'create');
    const styles = createStyleSheet((t) => ({
      a: { color: t.colors.fg },
      v: variants({ axes: { on: { true: { opacity: 0.2 } } } }),
      f: () => ({ width: 1 }),
    }));
    const s = resolveStyles(styles, handles.dark);
    s.v({ on: true });
    for (const call of spy.mock.calls) {
      const arg = call[0] as Record<string, unknown>;
      for (const k of Object.keys(arg)) {
        const v = arg[k];
        expect(typeof v).toBe('object');
        expect(Array.isArray(v)).toBe(false);
        expect((v as { __v?: unknown }).__v).toBeUndefined();
      }
    }
    spy.mockRestore();
  });
});
