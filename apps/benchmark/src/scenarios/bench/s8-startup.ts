// S8 startup: module import (require) time for 200 sheets. A module is evaluated only once per session, so 3 copies = 3 samples (warmup 0, rounds 3), rotating order each round.
import type { BenchScenario, Impl } from 'bench-harness';

type Mod = { sheets: readonly unknown[] };
const loaders: Record<string, Array<() => Mod>> = {
  a: [() => require('./gen/s8-a-0'), () => require('./gen/s8-a-1'), () => require('./gen/s8-a-2')],
  d: [() => require('./gen/s8-d-0'), () => require('./gen/s8-d-1'), () => require('./gen/s8-d-2')],
  dt: [() => require('./gen/s8-dt-0'), () => require('./gen/s8-dt-1'), () => require('./gen/s8-dt-2')],
};
function impl(key: string, label: string): Impl {
  return {
    key,
    label,
    run: async (ctx) => {
      const load = loaders[key][ctx.round];
      const t0 = performance.now();
      const m = load();
      const ms = performance.now() - t0;
      return { metrics: { ms }, check: m.sheets.length === 200 };
    },
  };
}
export const S8: BenchScenario = {
  id: 'S8',
  title: 'S8 startup (require module with 200 sheets)',
  unit: 'ms',
  primary: 'ms',
  warmup: 0,
  rounds: 3,
  compare: [
    { target: 'd', baseline: 'a', metric: 'ms', tag: 'startup static' },
    { target: 'dt', baseline: 'a', metric: 'ms', tag: 'startup themed def' },
  ],
  impls: [impl('a', 'StyleSheet.create ×200'), impl('d', 'createStyleSheet(obj) ×200'), impl('dt', 'createStyleSheet(factory) ×200')],
};
