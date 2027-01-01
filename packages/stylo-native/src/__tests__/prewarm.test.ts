import { createStyleSheet, defineThemes, variants, resolveStyles, prewarm, __resetForTests } from '../core/index';
import { unwrap } from '../core/dev';
import { light, dark } from './theme';

beforeEach(() => __resetForTests());

describe('prewarm', () => {
  test('omitting defs = build slots of all live definitions (idempotent), does not fill variant entries', () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    const a = createStyleSheet((t) => ({ x: { color: t.colors.fg } }));
    const b = createStyleSheet((t) => ({ v: variants({ axes: { on: { true: { color: t.colors.fg } } } }) }));
    const fa = jest.spyOn(a, 'factory');
    const fb = jest.spyOn(b, 'factory');
    prewarm(handles.dark);
    expect(fa).toHaveBeenCalledTimes(1); // dark only
    expect(fb).toHaveBeenCalledTimes(1);
    expect(unwrap(a).slots[handles.dark.i]!.handle).toBe(handles.dark);
    expect(unwrap(b).slots[handles.dark.i]!.tables[0].entries.filter((e) => e !== undefined)).toEqual([]);
    prewarm(handles.dark);
    expect(fa).toHaveBeenCalledTimes(1); // idempotent
    expect(resolveStyles(a, handles.dark)).toBe(unwrap(a).slots[handles.dark.i]!.sheet);
  });

  test('specified defs = only that def (dev Proxy is unwrapped)', () => {
    const { handles } = defineThemes({ light, dark }, 'light');
    const a = createStyleSheet((t) => ({ x: { color: t.colors.fg } }));
    const b = createStyleSheet((t) => ({ y: { color: t.colors.bg } }));
    const fb = jest.spyOn(b, 'factory');
    prewarm(handles.dark, [a]);
    expect(unwrap(a).slots[handles.dark.i]).toBeDefined();
    expect(unwrap(b).slots.length).toBe(0);
    expect(fb).not.toHaveBeenCalled();
  });
});
