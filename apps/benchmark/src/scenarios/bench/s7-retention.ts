// S7 retention (H5 redefinition): 100 defs, prewarm N themes → release → heap after churn (GC induced). Based on HermesInternal.getInstrumentedStats (no forced GC → approximate)
import { createStyleSheet, createTheme, releaseTheme } from 'stylo-native';
import { prewarm } from 'stylo-native/core';
import { hermesStats, sleep, type BenchScenario } from 'bench-harness';
import { dark } from '../../theme';
import { makeStyles } from './sheets';

const D = 100;
const NS = [0, 4, 8, 16];
const defs = [] as Array<ReturnType<typeof createStyleSheet<ReturnType<typeof makeStyles>>>>;
for (let k = 0; k < D; k++) defs.push(createStyleSheet((t) => makeStyles(t)));

function churn(): number {
  let keep: unknown[][] = [];
  let n = 0;
  for (let i = 0; i < 120; i++) {
    const a: unknown[] = new Array(4000);
    for (let j = 0; j < 4000; j++) a[j] = { j };
    keep.push(a);
    if (keep.length > 16) keep.shift();
    n += a.length;
  }
  keep = [];
  return n + keep.length;
}
const pick = (s: Record<string, number> | null, k: string): number => (s !== null && k in s ? s[k] : NaN);

export const S7: BenchScenario = {
  id: 'S7',
  title: 'S7 retention (100 defs × N themes prewarm → release → churn)',
  unit: 'bytes',
  primary: 'live16',
  warmup: 0,
  rounds: 1,
  compare: [],
  impls: [
    {
      key: 'd',
      label: 'stylo prewarm N themes',
      run: async () => {
        const metrics: Record<string, number> = {};
        let ok = true;
        const keys = hermesStats();
        const liveKey = keys !== null && 'js_allocatedBytes' in keys ? 'js_allocatedBytes' : 'js_heapSize';
        for (const n of NS) {
          churn();
          await sleep(200);
          const before = hermesStats();
          const hs = [];
          for (let i = 0; i < n; i++) {
            const h = createTheme({ ...dark, colors: { ...dark.colors } });
            prewarm(h, defs);
            hs.push(h);
          }
          const warm = hermesStats();
          for (const h of hs) ok = releaseTheme(h) && ok;
          churn();
          await sleep(200);
          const after = hermesStats();
          metrics['alloc' + n] = pick(warm, 'js_totalAllocatedBytes') - pick(before, 'js_totalAllocatedBytes');
          metrics['live' + n] = pick(warm, liveKey) - pick(before, liveKey);
          metrics['after' + n] = pick(after, liveKey) - pick(before, liveKey);
          metrics['gcs' + n] = pick(after, 'js_numGCs') - pick(before, 'js_numGCs');
        }
        return { metrics, check: ok, note: 'liveKey=' + liveKey + ' keys=' + (keys === null ? 'none' : Object.keys(keys).join(',')) };
      },
    },
  ],
};
