// S4 variant flip: 1000 items, on/off toggle ×20. a = hand-written array [s.base, on && s.on], c = inline object, d = themed s.button({on}), ds = static createStyleSheet + variants
import { type ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createStyleSheet, useStyles, variants } from 'stylo-native';
import { median, sum, type BenchRoot, type BenchScenario, type Impl } from 'bench-harness';
import { light } from '../../theme';
import { Sentinel, resetSentinel, sentinelLog } from './sheets';

const N = 1000;
const FLIPS = 20;
type ItemProps = { i: number; on: boolean };

const sa = StyleSheet.create({
  base: { height: 20, paddingHorizontal: 8, borderRadius: 4, backgroundColor: light.colors.card },
  on: { backgroundColor: light.colors.accent },
  text: { color: light.colors.fg, fontSize: 12 },
});
const sd = createStyleSheet((t) => ({
  button: variants({
    base: { height: 20, paddingHorizontal: t.space.md, borderRadius: t.radius.sm, backgroundColor: t.colors.card },
    axes: { on: { true: { backgroundColor: t.colors.accent } } },
  }),
  text: { color: t.colors.fg, fontSize: 12 },
}));
const ss = createStyleSheet({
  button: variants({
    base: { height: 20, paddingHorizontal: 8, borderRadius: 4, backgroundColor: light.colors.card },
    axes: { on: { true: { backgroundColor: light.colors.accent } } },
  }),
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
function ItemC({ i, on }: ItemProps) {
  const st = { height: 20, paddingHorizontal: 8, borderRadius: 4, backgroundColor: on ? light.colors.accent : light.colors.card };
  return (
    <View style={st}>
      <Text style={{ color: light.colors.fg, fontSize: 12 }}>{i}</Text>
      {i === 0 ? <Sentinel value={st} step={on ? 1 : 0} /> : null}
    </View>
  );
}
function ItemD({ i, on }: ItemProps) {
  const s = useStyles(sd);
  const st = s.button({ on });
  return (
    <View style={st}>
      <Text style={s.text}>{i}</Text>
      {i === 0 ? <Sentinel value={st} step={on ? 1 : 0} /> : null}
    </View>
  );
}
function ItemDS({ i, on }: ItemProps) {
  const st = ss.button({ on });
  return (
    <View style={st}>
      <Text style={ss.text}>{i}</Text>
      {i === 0 ? <Sentinel value={st} step={on ? 1 : 0} /> : null}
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
function bg(v: unknown): unknown {
  const f = StyleSheet.flatten(v as never) as { backgroundColor?: unknown } | undefined;
  return f ? f.backgroundColor : undefined;
}
function verify(): boolean {
  if (sentinelLog.length < FLIPS + 1) return false;
  return sentinelLog.every((e) => bg(e.value) === (e.step === 1 ? light.colors.accent : light.colors.card));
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
    { target: 'd', baseline: 'a', metric: 'total', tag: 'gate2/H3' },
    { target: 'ds', baseline: 'a', metric: 'total', tag: 'H3 static variants' },
    { target: 'd', baseline: 'c', metric: 'total', tag: 'vs inline' },
    { target: 'd', baseline: 'a', metric: 'perFlip', tag: 'gate2/H3 perFlip' },
  ],
  impls: [impl('a', 'hand array [base, on && on]', ItemA), impl('c', 'inline object', ItemC), impl('d', 'stylo themed s.button({on})', ItemD), impl('ds', 'stylo static variants', ItemDS)],
};
