/** Duplicate package installation: via the Symbol.for slot, a second package copy adopts the ThemedDef/ThemeHandle classes, store, and counters. */
import { light, dark } from './theme';
type Core = typeof import('../core/index');
type Main = typeof import('../index');

function load<T>(path: string): T {
  let m!: T;
  jest.isolateModules(() => {
    m = require(path);
  });
  return m;
}

describe('duplicate package copies', () => {
  test('defineThemes from copy A + createStyleSheet from copy B → instanceof and slot sharing hold in resolveStyles/useStyles from A', () => {
    const A = load<Core>('../core/index');
    A.__resetForTests();
    const B = load<Core>('../core/index');
    const mainA = load<Main>('../index');
    expect(A).not.toBe(B);
    const { handles, store } = A.defineThemes({ light, dark }, 'light');
    const defB = B.createStyleSheet((t) => ({ card: { backgroundColor: t.colors.bg } }));
    const s = A.resolveStyles(defB, handles.dark);
    expect(s.card).toEqual({ backgroundColor: '#000' });
    expect(B.resolveStyles(defB, handles.dark)).toBe(s);
    const hB = B.createTheme({ ...light }, 'fromB');
    expect(hB.i).toBe(2); // same counter
    store.set(hB); // A's store recognizes B's handle via instanceof
    expect(store.get()).toBe(hB);
    expect(B.releaseTheme(handles.dark)).toBe(true);
    expect(mainA.useStyles).toBeDefined();
  });
});
