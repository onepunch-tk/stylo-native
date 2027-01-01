import { StyleSheet } from 'react-native';
import { createStyleSheet, defineThemes, variants, resolveStyles, __resetForTests } from '../core/index';
import { light, dark } from './theme';

beforeEach(() => __resetForTests());

describe('variants', () => {
  test('mixed-radix index correctness (boolean composition · default false · first enum value · defaults)', () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    const styles = createStyleSheet((t) => ({
      button: variants({
        base: { borderRadius: 8 },
        axes: {
          tone: { primary: { backgroundColor: t.colors.accent }, ghost: { borderWidth: 1 } },
          size: { sm: { height: 32 }, md: { height: 40 } },
          disabled: { true: { opacity: 0.4 } },
        },
        defaults: { size: 'md' },
      }),
    }));
    const s = resolveStyles(styles, handles.light);
    expect(s.button()).toEqual({ borderRadius: 8, backgroundColor: '#06f', height: 40 });
    expect(s.button({})).toBe(s.button());
    expect(s.button({ disabled: false })).toBe(s.button());
    expect(s.button({ tone: 'primary', size: 'md', disabled: false })).toBe(s.button());
    expect(s.button({ disabled: true })).toEqual({ borderRadius: 8, backgroundColor: '#06f', height: 40, opacity: 0.4 });
    expect(s.button({ tone: 'ghost', size: 'sm' })).toEqual({ borderRadius: 8, borderWidth: 1, height: 32 });
    expect(s.button({ tone: 'ghost', size: 'sm' })).toBe(s.button({ size: 'sm', tone: 'ghost' })); // order-independent
    // axis order applied: later axes override earlier ones
    const styles2 = createStyleSheet({
      x: variants({ axes: { a: { one: { width: 1 }, two: { width: 2 } }, b: { true: { width: 9 } } } }),
    });
    expect(styles2.x({ a: 'two', b: true })).toEqual({ width: 9 });
    expect(styles2.x({ a: 'two' })).toEqual({ width: 2 });
  });

  test('entries are lazy (holey) per index and identity is fixed per (def, handle, index); only rendered combinations are created', () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    const styles = createStyleSheet(() => ({
      v: variants({ axes: { tone: { a: { width: 1 }, b: { width: 2 } }, on: { true: { height: 1 } } } }),
    }));
    const spy = jest.spyOn(StyleSheet, 'create');
    const s = resolveStyles(styles, handles.light);
    const createCallsAfterBuild = spy.mock.calls.length; // one plain create in buildSheet
    const e1 = s.v({ tone: 'b', on: true });
    expect(spy.mock.calls.length).toBe(createCallsAfterBuild + 1);
    expect(spy.mock.calls[createCallsAfterBuild][0]).toEqual({ e: { width: 2, height: 1 } });
    expect(s.v({ tone: 'b', on: true })).toBe(e1);
    expect(spy.mock.calls.length).toBe(createCallsAfterBuild + 1); // warm path: no repeat create call
    expect(Object.isFrozen(e1)).toBe(true);
    spy.mockRestore();
  });

  test('release path: undeclared values use default ordinal (no warning), unknown keys ignored', () => {
    const styles = createStyleSheet({ v: variants({ axes: { tone: { a: { width: 1 }, b: { width: 2 } } } }) });
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect((styles.v as (a: object) => object)({ tone: 'zzz', extra: 1 })).toEqual({ width: 1 });
    expect(spy).toHaveBeenCalledTimes(1); // dev: W15 once
    expect((styles.v as (a: object) => object)({ tone: 'zzz' })).toEqual({ width: 1 });
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});
