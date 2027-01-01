// S4 variant flip: 1000 items, on/off toggle ×20. a = hand-written array [s.base, on && s.on], nativewind = conditional className composition (no declarative variants). Correctness is judged by item 0's rendered backgroundColor
import { type ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { median, sum, type BenchRoot, type BenchScenario, type Impl } from 'bench-harness';
import { light } from '../theme';
import { ProbeView, Sentinel, bg, resetSentinel, sameColor, sentinelLog } from './sheets';

const N = 1000;
const FLIPS = 20;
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
function ItemNW({ i, on }: ItemProps) {
  const cn = `h-[20px] px-md rounded-sm ${on ? 'bg-accent dark:bg-accent-dark' : 'bg-card dark:bg-card-dark'}`;
  if (i === 0) {
    return (
      <ProbeView className={cn} step={on ? 1 : 0}>
        <Text className="text-fg dark:text-fg-dark text-[12px]">{i}</Text>
      </ProbeView>
    );
  }
  return (
    <View className={cn}>
      <Text className="text-fg dark:text-fg-dark text-[12px]">{i}</Text>
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < N; i++) indices.push(i);
function makeRoot(Item: ComponentType<ItemProps>): BenchRoot {
  return function Root({ step, onLayout }) {
    const on = step % 2 === 1;
    return (
      <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
        {indices.map((i) => (
          <Item key={i} i={i} on={on} />
        ))}
      </View>
    );
  };
}
/** Whether the rendered style matches the on state (arrays are flattened) */
function verify(): boolean {
  if (sentinelLog.length < FLIPS + 1) return false;
  return sentinelLog.every((e) => sameColor(bg(e.value), e.step === 1 ? light.colors.accent : light.colors.card));
}

function impl(key: string, label: string, Item: ComponentType<ItemProps>): Impl {
  const Root = makeRoot(Item);
  return {
    key,
    label,
    run: async (ctx) => {
      resetSentinel();
      await ctx.mount(Root, 1);
      const steps: number[] = [];
      for (let k = 1; k <= FLIPS; k++) {
        const r = await ctx.step(k, 0);
        steps.push(r.commit - r.t0);
      }
      return { metrics: { total: sum(steps), perFlip: median(steps) }, steps, check: verify() };
    },
  };
}

export const S4: BenchScenario = {
  id: 'S4',
  title: 'S4 variant flip (1000 items ×20)',
  unit: 'ms',
  primary: 'total',
  compare: [
    { target: 'nativewind', baseline: 'a', metric: 'total', tag: 'competitor' },
    { target: 'nativewind', baseline: 'a', metric: 'perFlip', tag: 'competitor perFlip' },
  ],
  impls: [impl('a', 'hand array [base, on && on]', ItemA), impl('nativewind', 'NativeWind conditional className', ItemNW)],
};
