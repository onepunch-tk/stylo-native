// S10 reanimated worklet capture: 100 animated cards (Animated.View + useAnimatedStyle, one shared value per card drives opacity/translate), 50 defs (2 cards share 1 sheet), light↔dark switches ×4.
// whole-sheet = the worklet captures the entire useStyles result s and reads s.card.backgroundColor inside (deps are automatic from closure) / primitives = extract only bg during render and the worklet captures just that string (deps [s] explicit).
// -s = 8 sheet keys, -l = 48 keys. Every key reads theme colors (so on capture the entire sheet is a new object).
// Each run creates a fresh dark sheet with createTheme(dark): first (1st switch →dark) is cold for both stylo build and worklets serialization, switch (2nd switch →light) is warm for both
// (worklets' serializable cache is keyed by object identity, so it reuses the light sheet serialized at mount).
// mount = t0→last onLayout (container + last card). first/switch = t0→commit (last useLayoutEffect). settleFirst/settle = same switch's t0→microtask after passive effect
// (runs after the worklet serialization microtask queued by useAnimatedStyle's startMapper, so it includes the serialization cost of the captured object. In release, serialization happens in this microtask, not in the effect).
// check = whether the value read on the UI runtime from the captured value (s.card.backgroundColor or bg) by card 0's useAnimatedReaction and reported via scheduleOnRN equals the expected theme card color on each mount·switch.
// Reports arrive after the next UI frame's mapper execution, so each mount·switch waits for arrival before the next switch (otherwise the mapper for switch k is removed by switch k+1's stopMapper before running and the report is missed).
import { useEffect, type ComponentType } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ThemeProvider, createStyleSheet, createTheme, releaseTheme, useStyles, type ThemeHandle } from 'stylo-native';
import { sleep, type BenchRoot, type BenchScenario, type Impl } from 'bench-harness';
import { dark, handles, light, type AppTheme } from '../../theme';

const N = 100;
const K = 50;
const SWITCHES = 4;

function makeStylesS(t: AppTheme) {
  const c = t.colors;
  return {
    card: { backgroundColor: c.card, borderRadius: 4 },
    text: { color: c.fg, fontSize: 12 },
    title: { color: c.accent, fontSize: 12, marginLeft: 4 },
    row: { flexDirection: 'row' as const, alignItems: 'center' as const, height: 20, borderColor: c.card },
    pad: { paddingHorizontal: 8, paddingVertical: 2, borderColor: c.bg },
    bold: { fontWeight: '700' as const, color: c.fg },
    border: { borderWidth: 1, borderColor: c.accent },
    badge: { backgroundColor: c.accent, borderRadius: 8 },
  };
}
function makeStylesL(t: AppTheme) {
  const c = t.colors;
  const extra = {} as Record<string, { color: string; padding: number }>;
  for (let i = 0; i < 40; i++) extra['x' + i] = { color: c.fg, padding: i };
  return { ...makeStylesS(t), ...extra };
}
type DefS = ReturnType<typeof createStyleSheet<ReturnType<typeof makeStylesS>>>;
type DefL = ReturnType<typeof createStyleSheet<ReturnType<typeof makeStylesL>>>;
type Def = DefS | DefL;

const defsS: DefS[] = [];
const defsL: DefL[] = [];
for (let k = 0; k < K; k++) {
  defsS.push(createStyleSheet((t) => makeStylesS(t)));
  defsL.push(createStyleSheet((t) => makeStylesL(t)));
}

let darkHandle: ThemeHandle | null = null; // createTheme per run

/** Card 0 background color read and reported on the UI runtime (one entry per mount + switch) */
const uiLog: string[] = [];
function recordUi(v: string): void {
  uiLog.push(v);
}
function ProbeWhole({ s }: { s: { card: { backgroundColor: string } } }) {
  useAnimatedReaction(
    () => s.card.backgroundColor,
    (cur, prev) => {
      if (cur !== prev) scheduleOnRN(recordUi, cur);
    },
  );
  return null;
}
function ProbePrim({ bg }: { bg: string }) {
  useAnimatedReaction(
    () => bg,
    (cur, prev) => {
      if (cur !== prev) scheduleOnRN(recordUi, cur);
    },
  );
  return null;
}

/** Microtask timestamp after the passive effect (after the worklet serialization microtask) */
let settleCb: ((t: number) => void) | null = null;
function SettleProbe({ step }: { step: number }) {
  useEffect(() => {
    queueMicrotask(() => {
      if (settleCb !== null) settleCb(performance.now());
    });
  }, [step]);
  return null;
}

type CardProps = { def: Def; i: number; onLayout: (() => void) | undefined };

function useDrive() {
  const sv = useSharedValue(0);
  useEffect(() => {
    sv.value = withRepeat(withTiming(1, { duration: 500 }), -1, true);
  }, [sv]);
  return sv;
}
function CardWhole({ def, i, onLayout }: CardProps) {
  const s = useStyles(def);
  const sv = useDrive();
  const anim = useAnimatedStyle(() => ({ opacity: 0.5 + sv.value * 0.5, transform: [{ translateX: sv.value * 8 }], backgroundColor: s.card.backgroundColor }));
  return (
    <Animated.View style={[s.row, anim]} onLayout={onLayout}>
      <Text style={s.text}>{i}</Text>
      {i === 0 ? <ProbeWhole s={s} /> : null}
    </Animated.View>
  );
}
function CardPrim({ def, i, onLayout }: CardProps) {
  const s = useStyles(def);
  const sv = useDrive();
  const bg = s.card.backgroundColor;
  const anim = useAnimatedStyle(() => ({ opacity: 0.5 + sv.value * 0.5, transform: [{ translateX: sv.value * 8 }], backgroundColor: bg }), [s]);
  return (
    <Animated.View style={[s.row, anim]} onLayout={onLayout}>
      <Text style={s.text}>{i}</Text>
      {i === 0 ? <ProbePrim bg={bg} /> : null}
    </Animated.View>
  );
}

const indices: number[] = [];
for (let i = 0; i < N; i++) indices.push(i);

function makeRoot(Card: ComponentType<CardProps>, defs: readonly Def[]): BenchRoot {
  return function Root({ step, onLayout }) {
    return (
      <ThemeProvider theme={step % 2 === 1 ? darkHandle! : handles.light}>
        <View style={{ flex: 1, overflow: 'hidden' }} onLayout={onLayout}>
          {indices.map((i) => (
            <Card key={i} def={defs[i % K]} i={i} onLayout={i === N - 1 ? onLayout : undefined} />
          ))}
          <SettleProbe step={step} />
        </View>
      </ThemeProvider>
    );
  };
}

function verify(): boolean {
  if (uiLog.length !== SWITCHES + 1) return false;
  return uiLog.every((v, idx) => v === (idx % 2 === 1 ? dark.colors.card : light.colors.card));
}
/** Wait until n UI runtime reports arrive (bounded; if none arrive, verify becomes false) */
async function waitUi(n: number): Promise<void> {
  for (let i = 0; i < 60 && uiLog.length < n; i++) await sleep(16);
}

function impl(key: string, label: string, Card: ComponentType<CardProps>, defs: readonly Def[]): Impl {
  const Root = makeRoot(Card, defs);
  return {
    key,
    label,
    run: async (ctx) => {
      uiLog.length = 0;
      darkHandle = createTheme(dark);
      const m = await ctx.mount(Root, 2);
      await waitUi(1);
      const steps: number[] = [];
      const settles: number[] = [];
      for (let k = 1; k <= SWITCHES; k++) {
        const settled = new Promise<number>((res) => {
          settleCb = res;
        });
        const r = await ctx.step(k, 0);
        const ts = await settled;
        settleCb = null;
        steps.push(r.commit - r.t0);
        settles.push(ts - r.t0);
        await waitUi(k + 1);
      }
      return {
        metrics: { mount: m.layout - m.t0, first: steps[0], switch: steps[1], settleFirst: settles[0], settle: settles[1] },
        steps,
        check: m.layouts === 2 && verify(),
      };
    },
    after: () => {
      if (darkHandle !== null) {
        releaseTheme(darkHandle);
        darkHandle = null;
      }
    },
  };
}

export const S10: BenchScenario = {
  id: 'S10',
  title: 'S10 reanimated worklet capture',
  unit: 'ms',
  primary: 'switch',
  compare: [
    { target: 'whole-sheet-s', baseline: 'primitives-s', metric: 'switch', tag: 'H9 small' },
    { target: 'whole-sheet-l', baseline: 'primitives-l', metric: 'switch', tag: 'H9 large' },
    { target: 'whole-sheet-l', baseline: 'whole-sheet-s', metric: 'switch', tag: 'H9 size scaling' },
    { target: 'whole-sheet-s', baseline: 'primitives-s', metric: 'settle', tag: 'H9 small (settle)' },
    { target: 'whole-sheet-l', baseline: 'primitives-l', metric: 'settle', tag: 'H9 large (settle)' },
    { target: 'whole-sheet-l', baseline: 'whole-sheet-s', metric: 'settle', tag: 'H9 size scaling (settle)' },
    { target: 'whole-sheet-s', baseline: 'primitives-s', metric: 'settleFirst', tag: 'H9 small (settle first)' },
    { target: 'whole-sheet-l', baseline: 'primitives-l', metric: 'settleFirst', tag: 'H9 large (settle first)' },
    { target: 'whole-sheet-l', baseline: 'whole-sheet-s', metric: 'settleFirst', tag: 'H9 size scaling (settle first)' },
  ],
  impls: [
    impl('whole-sheet-s', 'worklet captures whole sheet (8 keys)', CardWhole, defsS),
    impl('primitives-s', 'worklet captures primitives (8 keys)', CardPrim, defsS),
    impl('whole-sheet-l', 'worklet captures whole sheet (48 keys)', CardWhole, defsL),
    impl('primitives-l', 'worklet captures primitives (48 keys)', CardPrim, defsL),
  ],
};
