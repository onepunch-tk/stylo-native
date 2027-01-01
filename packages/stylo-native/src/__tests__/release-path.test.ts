/** __DEV__ = false path: no Proxy, freeze, or dev messages exist (dev/release split test). */
import { types } from 'node:util';
import { light, dark } from './theme';

type Core = typeof import('../core/index');

function loadRelease(): Core {
  let core!: Core;
  jest.isolateModules(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    core = require('../core/index');
    core.__resetForTests();
  });
  return core;
}
afterEach(() => {
  (globalThis as { __DEV__?: boolean }).__DEV__ = true;
});

describe('release path (__DEV__ = false)', () => {
  test('themed def is raw instance (no Proxy), sheet container non-frozen, no W1/W15', () => {
    const core = loadRelease();
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { handles } = core.defineThemes({ light, dark }, 'light');
    const styles = core.createStyleSheet((t) => ({
      card: { backgroundColor: t.colors.bg },
      v: core.variants({ axes: { tone: { a: { width: 1 }, b: { width: 2 } } } }),
      fn: () => ({ width: 3 }),
    }));
    expect(types.isProxy(styles)).toBe(false);
    expect((styles as unknown as { card: unknown }).card).toBeUndefined(); // undefined without warning (key does not exist)
    const s = core.resolveStyles(styles, handles.light);
    expect(Object.isFrozen(s)).toBe(false);
    expect(Object.isFrozen(s.fn())).toBe(false);
    expect((s.v as (a: object) => object)({ tone: 'zzz' })).toEqual({ width: 1 });
    expect(err).not.toHaveBeenCalled();
    err.mockRestore();
  });

  test('selecting released handle in release is detached build only (no message), releaseTheme(current) is false', () => {
    const core = loadRelease();
    const err = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { handles, store } = core.defineThemes({ light, dark }, 'light');
    const styles = core.createStyleSheet((t) => ({ card: { backgroundColor: t.colors.bg } }));
    const h = core.createTheme({ ...light });
    core.releaseTheme(h);
    expect(core.resolveStyles(styles, h)).not.toBe(core.resolveStyles(styles, h));
    expect(core.releaseTheme(handles.light)).toBe(false);
    store.set('nope' as never);
    expect(err).not.toHaveBeenCalled();
    err.mockRestore();
  });
});
