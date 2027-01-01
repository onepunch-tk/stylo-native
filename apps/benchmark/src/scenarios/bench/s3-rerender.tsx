// S3 re-render: 1000 themed Views, unrelated state (tick) ×50, stable references. a/b/d. Variants: base / prop (changing prop before style, C2) / text (Text array style, H8)
import { useContext, useMemo, type ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStyles } from 'stylo-native';
import { median, sum, type BenchRoot, type BenchScenario, type Impl } from 'bench-harness';
import { light } from '../../theme';
import { ThemeObjCtx, makeStyles, sheetA, sheetD, type Styles } from './sheets';

const N = 1000;
const TICKS = 50;
type Variant = 'base' | 'prop' | 'text';
type ItemProps = { i: number; tick: number };

function render(s: Styles, i: number, tick: number, v: Variant) {
  if (v === 'prop') {
    return (
      <View accessibilityLabel={'r' + tick} style={s.row}>
        <Text style={s.text}>{i}</Text>
      </View>
    );
  }
  if (v === 'text') {
    return (
      <View style={s.row}>
        <Text style={[s.text, s.bold]}>{i}</Text>
      </View>
    );
  }
  return (
    <View style={s.row}>
      <Text style={s.text}>{i}</Text>
    </View>
  );
}
function items(v: Variant) {
  const A = ({ i, tick }: ItemProps) => render(sheetA, i, tick, v);
  const B = ({ i, tick }: ItemProps) => {
    const t = useContext(ThemeObjCtx);
    const s = useMemo(() => StyleSheet.create(makeStyles(t)), [t]);
    return render(s, i, tick, v);
  };
  const D = ({ i, tick }: ItemProps) => {
    const s = useStyles(sheetD);
    return render(s, i, tick, v);
  };
  return { A, B, D };
}

const indices: number[] = [];
for (let i = 0; i < N; i++) indices.push(i);

function makeRoot(Item: ComponentType<ItemProps>): BenchRoot {
  return function Root({ step, onLayout }) {
    return (
      <ThemeObjCtx.Provider value={light}>
        <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
          {indices.map((i) => (
            <Item key={i} i={i} tick={step} />
          ))}
        </View>
      </ThemeObjCtx.Provider>
    );
  };
}

function impl(key: string, label: string, Item: ComponentType<ItemProps>): Impl {
  const Root = makeRoot(Item);
  return {
    key,
    label,
    run: async (ctx) => {
      const m = await ctx.mount(Root, 1);
      const steps: number[] = [];
      for (let k = 1; k <= TICKS; k++) {
        const r = await ctx.step(k, 0);
        steps.push(r.commit - r.t0);
      }
      return { metrics: { total: sum(steps), perTick: median(steps), mountRender: m.commit - m.t0 }, steps, check: steps.length === TICKS };
    },
  };
}

function scenario(id: string, v: Variant, title: string, tag: string): BenchScenario {
  const it = items(v);
  return {
    id,
    title,
    unit: 'ms',
    primary: 'total',
    compare: [
      { target: 'd', baseline: 'b', metric: 'total', tag },
      { target: 'd', baseline: 'a', metric: 'total', tag: 'delta(report only)' },
      { target: 'd', baseline: 'b', metric: 'perTick', tag: tag + ' perTick' },
    ],
    impls: [impl('a', 'StyleSheet.create', it.A), impl('b', 'StyleSheet + useContext + useMemo', it.B), impl('d', 'stylo useStyles', it.D)],
  };
}
export const S3 = scenario('S3', 'base', 'S3 re-render (1000 items, unrelated state ×50)', 'gate1/H1');
export const S3p = scenario('S3p', 'prop', 'S3p re-render (changing prop before style)', 'H8 prop-before-style');
export const S3t = scenario('S3t', 'text', 'S3t re-render (Text array style)', 'H8 Text array');
