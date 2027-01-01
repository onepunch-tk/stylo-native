import { types } from 'node:util';
import { createStyleSheet, defineThemes, resolveStyles, __resetForTests } from '../core/index';
import { useStyles } from '../index';
import { G } from '../core/global';
import { RAW, unwrap } from '../core/dev';
import { light, dark } from './theme';

beforeEach(() => __resetForTests());

describe('dev Proxy', () => {
  test('string key outside allowlist → one console.error (defId:key) + undefined, non-throwing', () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const styles = createStyleSheet((t) => ({ card: { backgroundColor: t.colors.bg } }));
    expect(types.isProxy(styles)).toBe(true);
    const anyS = styles as unknown as Record<string, unknown>;
    expect(anyS.card).toBeUndefined();
    expect(anyS.card).toBeUndefined();
    expect(err).toHaveBeenCalledTimes(1);
    expect(err.mock.calls[0][0]).toBe(
      '[stylo] styles.card was read on a themed definition. Call useStyles(styles) inside a component (or resolveStyles(styles, handle) outside React) and read .card on the result.',
    );
    expect(anyS.title).toBeUndefined();
    expect(err).toHaveBeenCalledTimes(2); // different key warns once again
    const other = createStyleSheet((t) => ({ card: { backgroundColor: t.colors.bg } }));
    expect((other as unknown as Record<string, unknown>).card).toBeUndefined();
    expect(err).toHaveBeenCalledTimes(3); // different def warns once again
    err.mockRestore();
  });

  test('symbol keys and allowlist keys pass through, instanceof holds, RAW unwrap, Jest/console/await probes do not throw', async () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const styles = createStyleSheet((t) => ({ card: { backgroundColor: t.colors.bg } }));
    const anyS = styles as unknown as Record<string | symbol, unknown>;
    expect(styles instanceof G.ThemedDef).toBe(true);
    expect(Array.isArray(anyS.slots)).toBe(true);
    expect(typeof anyS.factory).toBe('function');
    expect(anyS.then).toBeUndefined();
    expect(anyS.toJSON).toBeUndefined();
    expect(anyS.$$typeof).toBeUndefined();
    expect(anyS['@@__IMMUTABLE_ITERABLE__@@']).toBeUndefined();
    expect(anyS[Symbol.toStringTag]).toBeUndefined();
    expect(anyS[Symbol.iterator]).toBeUndefined();
    expect(anyS[RAW]).toBe(unwrap(styles));
    expect(types.isProxy(unwrap(styles))).toBe(false);
    expect(await styles).toBe(styles); // thenable probe
    expect(() => JSON.stringify(styles)).not.toThrow();
    expect(() => String(styles)).not.toThrow();
    expect(() => expect(styles).toEqual(expect.anything())).not.toThrow(); // pretty-format probe
    expect(err).not.toHaveBeenCalled();
    err.mockRestore();
  });

  test('spread def is static passthrough + one W2 warning (per object)', () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    defineThemes({ light, dark }, 'light');
    const styles = createStyleSheet((t) => ({ card: { backgroundColor: t.colors.bg } }));
    const spread = { ...(styles as object) } as Record<string, unknown>;
    expect(Object.keys(spread)).toEqual(['factory', 'slots', 'meta']);
    expect(useStyles(spread)).toBe(spread);
    useStyles(spread);
    expect(err).toHaveBeenCalledTimes(1);
    expect(err.mock.calls[0][0]).toMatch(/spread ThemedSheet/);
    err.mockRestore();
  });

  test('build/cache writes through Proxy are reflected in raw target', () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    const styles = createStyleSheet((t) => ({ card: { backgroundColor: t.colors.bg } }));
    const s = resolveStyles(styles, handles.light);
    expect(unwrap(styles).slots[0]!.sheet).toBe(s);
    expect(unwrap(styles).meta!.keys).toEqual(['card']);
  });
});
