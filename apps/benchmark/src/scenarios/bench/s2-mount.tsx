// S2 mount: 2000 View+Text, 3-element style arrays. a/b/c/d. render = t0→commit (layout effect), mount = t0→last onLayout (container + last item)
import { useContext, useMemo, type ComponentType } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStyles } from 'stylo-native';
import type { BenchRoot, BenchScenario, Impl } from 'bench-harness';
import { light } from '../../theme';
import { ThemeObjCtx, makeStyles, sheetA, sheetD } from './sheets';

const N = 2000;
type ItemProps = { i: number; onLayout: (() => void) | undefined };

function ItemA({ i, onLayout }: ItemProps) {
  return (
    <View style={[sheetA.row, sheetA.card, sheetA.pad]} onLayout={onLayout}>
      <Text style={[sheetA.text, sheetA.bold, sheetA.title]}>{i}</Text>
    </View>
  );
}
function ItemB({ i, onLayout }: ItemProps) {
  const t = useContext(ThemeObjCtx);
  const s = useMemo(() => StyleSheet.create(makeStyles(t)), [t]);
  return (
    <View style={[s.row, s.card, s.pad]} onLayout={onLayout}>
      <Text style={[s.text, s.bold, s.title]}>{i}</Text>
    </View>
  );
}
function ItemC({ i, onLayout }: ItemProps) {
  const t = useContext(ThemeObjCtx);
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', height: 20 },
        { backgroundColor: t.colors.card, borderRadius: t.radius.sm },
        { paddingHorizontal: 8, paddingVertical: 2 },
      ]}
      onLayout={onLayout}
    >
      <Text style={[{ color: t.colors.fg, fontSize: 12 }, { fontWeight: '700' }, { color: t.colors.accent, fontSize: 12, marginLeft: t.space.sm }]}>{i}</Text>
    </View>
  );
}
function ItemD({ i, onLayout }: ItemProps) {
  const s = useStyles(sheetD);
  return (
    <View style={[s.row, s.card, s.pad]} onLayout={onLayout}>
      <Text style={[s.text, s.bold, s.title]}>{i}</Text>
    </View>
  );
}

const indices: number[] = [];
for (let i = 0; i < N; i++) indices.push(i);

function makeRoot(Item: ComponentType<ItemProps>): BenchRoot {
  return function Root({ onLayout }) {
    return (
      <ThemeObjCtx.Provider value={light}>
        <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
          {indices.map((i) => (
            <Item key={i} i={i} onLayout={i === N - 1 ? onLayout : undefined} />
          ))}
        </View>
      </ThemeObjCtx.Provider>
    );
  };
}

const impl = (key: string, label: string, Item: ComponentType<ItemProps>): Impl => {
  const Root = makeRoot(Item);
  return {
    key,
    label,
    run: async (ctx) => {
      const r = await ctx.mount(Root, 2);
      return { metrics: { render: r.commit - r.t0, mount: r.layout - r.t0, layouts: r.layouts }, check: r.layouts === 2 };
    },
  };
};

export const S2: BenchScenario = {
  id: 'S2',
  title: 'S2 mount (2000 View+Text, 3-element style arrays)',
  unit: 'ms',
  primary: 'render',
  compare: [
    { target: 'd', baseline: 'b', metric: 'render', tag: 'parity' },
    { target: 'd', baseline: 'a', metric: 'render', tag: 'delta(report only)' },
    { target: 'd', baseline: 'c', metric: 'render', tag: 'vs inline' },
    { target: 'd', baseline: 'b', metric: 'mount', tag: 'parity(mount)' },
    { target: 'd', baseline: 'a', metric: 'mount', tag: 'delta(mount, report only)' },
  ],
  impls: [impl('a', 'StyleSheet.create', ItemA), impl('b', 'StyleSheet + useContext + useMemo', ItemB), impl('c', 'inline objects', ItemC), impl('d', 'stylo useStyles', ItemD)],
};
