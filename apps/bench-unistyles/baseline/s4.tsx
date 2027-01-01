// S4 baseline a: 1000 items, on/off toggle ×20, hand-written array [s.base, on && s.on]. Correctness is judged by item 0's rendered backgroundColor
import { StyleSheet, Text, View } from 'react-native';
import { median, sum, type BenchRoot, type Impl } from 'bench-harness';
import { light } from '../src/theme';
import { Sentinel, bg, resetSentinel, sameColor, sentinelLog } from './sheets';

export const S4_N = 1000;
export const S4_FLIPS = 20;
type ItemProps = { i: number; on: boolean };

const sa = StyleSheet.create({
  base: { height: 20, paddingHorizontal: 8, borderRadius: 4, backgroundColor: light.colors.card },
  on: { backgroundColor: light.colors.accent },
  text: { color: light.colors.fg, fontSize: 12 },
});

function ItemA({ i, on }: ItemProps) {
  const st = [sa.base, on && sa.on];
  return (
    <View style={st}>
      <Text style={sa.text}>{i}</Text>
      {i === 0 ? <Sentinel value={st} step={on ? 1 : 0} /> : null}
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < S4_N; i++) indices.push(i);

const RootA: BenchRoot = ({ step, onLayout }) => {
  const on = step % 2 === 1;
  return (
    <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
      {indices.map((i) => (
        <ItemA key={i} i={i} on={on} />
      ))}
    </View>
  );
};

/** Whether the rendered style matches the on state (arrays are flattened) */
export function verifyS4(): boolean {
  if (sentinelLog.length < S4_FLIPS + 1) return false;
  return sentinelLog.every((e) => sameColor(bg(e.value), e.step === 1 ? light.colors.accent : light.colors.card));
}

export const implA: Impl = {
  key: 'a',
  label: 'hand array [base, on && on]',
  run: async (ctx) => {
    resetSentinel();
    await ctx.mount(RootA, 1);
    const steps: number[] = [];
    for (let k = 1; k <= S4_FLIPS; k++) {
      const r = await ctx.step(k, 0);
      steps.push(r.commit - r.t0);
    }
    return { metrics: { total: sum(steps), perFlip: median(steps) }, steps, check: verifyS4() };
  },
};
