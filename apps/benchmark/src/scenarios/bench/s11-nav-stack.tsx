// S11 nav stack theme switch: each run mounts a new NavigationContainer + native stack, programmatically pushes from Screen1 (initial) to Screen5 to make a 5-deep stack, then
// switches via the app root ThemeProvider's store with store.set('dark'). Each screen has N themed consumers (useStyles + View); consumers increment a global counter in useLayoutEffect.
// switch = t0 → last useLayoutEffect of the switch commit (store.set and ctx.step are called in the same tick and batched into one commit). rerendered = number of consumers whose layout effect ran in that commit (reset to 0 right before the switch).
// impl: freeze-off / freeze-on = set react-native-screens enableFreeze(false|true) before mounting the container and restore the original value after the run (global setting).
// With freeze-on, unfocused screens are hidden via react-freeze (Suspense) so consumers do not receive the switch, and rerendered records that fact.
// On Fabric, native-stack does not freeze the screen directly below the focused one (Screen4) (keeping Animated value updates alive), so freeze-on's rerendered is the consumer count of Screen4+Screen5.
// Each push waits for the pushed screen's onLayout before the next push, and after the last screen's onLayout waits briefly so the freeze commit from DelayedFreeze (setTimeout 0) has finished before switching.
// check = whether the background color recorded on the switch commit by the focused depth-5 screen (Screen5) equals the dark theme's bg (unfocused screens are not judged).
import { NavigationContainer, StackActions, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackScreenProps } from '@react-navigation/native-stack';
import { memo, useLayoutEffect } from 'react';
import { View } from 'react-native';
import { enableFreeze, freezeEnabled } from 'react-native-screens';
import { createStyleSheet, useStyles } from 'stylo-native';
import { sleep, type BenchRoot, type BenchScenario, type Impl } from 'bench-harness';
import { dark, store } from '../../theme';

const N = 200;
const SCREENS = ['Screen1', 'Screen2', 'Screen3', 'Screen4', 'Screen5'] as const;
type ScreenName = (typeof SCREENS)[number];
type ParamList = Record<ScreenName, undefined>;

const def = createStyleSheet((t) => ({
  screen: { flex: 1, overflow: 'hidden' as const, backgroundColor: t.colors.bg },
  item: { height: 2, marginBottom: 1, backgroundColor: t.colors.card },
}));

/** Number of consumers whose layout effect ran in the switch commit */
let rendered = 0;
/** Background color rendered in the last commit for each screen (cleared right before the switch) */
const screenBg = new Map<ScreenName, string>();
/** Wait for the onLayout of a pushed screen */
let screenLayoutCb: ((name: ScreenName) => void) | null = null;
function waitScreenLayout(name: ScreenName): Promise<boolean> {
  return new Promise((res) => {
    const timer = setTimeout(() => {
      screenLayoutCb = null;
      res(false); // exits after 2 seconds if onLayout never arrives (surfaces in check)
    }, 2000);
    screenLayoutCb = (n) => {
      if (n !== name) return;
      clearTimeout(timer);
      screenLayoutCb = null;
      res(true);
    };
  });
}

function Consumer() {
  const s = useStyles(def);
  useLayoutEffect(() => {
    rendered++;
  });
  return <View style={s.item} />;
}

const indices: number[] = [];
for (let i = 0; i < N; i++) indices.push(i);

function Screen({ route }: NativeStackScreenProps<ParamList, ScreenName>) {
  const s = useStyles(def);
  const name = route.name;
  const bg = s.screen.backgroundColor;
  useLayoutEffect(() => {
    screenBg.set(name, bg);
  }, [name, bg]);
  return (
    <View
      style={s.screen}
      onLayout={() => {
        if (screenLayoutCb !== null) screenLayoutCb(name);
      }}
    >
      {indices.map((i) => (
        <Consumer key={i} />
      ))}
    </View>
  );
}

const navRef = createNavigationContainerRef<ParamList>();
const Stack = createNativeStackNavigator<ParamList>();
/** No props + memo: even when Root re-renders with step, the navigator tree does not re-render (only Context consumers remain in the switch commit) */
const NavStack = memo(function NavStack() {
  return (
    <NavigationContainer ref={navRef}>
      <Stack.Navigator initialRouteName="Screen1" screenOptions={{ headerShown: false, animation: 'none' }}>
        {SCREENS.map((name) => (
          <Stack.Screen key={name} name={name} component={Screen} />
        ))}
      </Stack.Navigator>
    </NavigationContainer>
  );
});
const Root: BenchRoot = () => <NavStack />;

let prevFreeze = false;

function impl(key: string, label: string, freeze: boolean): Impl {
  return {
    key,
    label,
    run: async (ctx) => {
      prevFreeze = freezeEnabled();
      enableFreeze(freeze);
      const first = waitScreenLayout(SCREENS[0]);
      await ctx.mount(Root, 0);
      let depthOk = await first;
      for (let k = 1; k < SCREENS.length; k++) {
        const laid = waitScreenLayout(SCREENS[k]);
        navRef.dispatch(StackActions.push(SCREENS[k]));
        depthOk = (await laid) && depthOk;
      }
      await sleep(100);
      screenBg.clear();
      rendered = 0;
      store.set('dark');
      const r = await ctx.step(1, 0);
      return {
        metrics: { switch: r.commit - r.t0, rerendered: rendered },
        check: depthOk && screenBg.get('Screen5') === dark.colors.bg,
      };
    },
    after: () => {
      enableFreeze(prevFreeze);
      store.set('light');
    },
  };
}

export const S11: BenchScenario = {
  id: 'S11',
  title: 'S11 nav stack theme switch',
  unit: 'ms',
  primary: 'switch',
  compare: [
    { target: 'freeze-on', baseline: 'freeze-off', metric: 'switch', tag: 'H14 freeze' },
    { target: 'freeze-on', baseline: 'freeze-off', metric: 'rerendered', tag: 'H14 rerendered consumers' },
  ],
  impls: [impl('freeze-off', 'native stack 5-deep, enableFreeze(false)', false), impl('freeze-on', 'native stack 5-deep, enableFreeze(true)', true)],
};
