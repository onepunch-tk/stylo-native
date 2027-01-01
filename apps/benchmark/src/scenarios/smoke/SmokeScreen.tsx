// smoke screen: static / themed / variants / theme toggle + self-verification (PASS/FAIL).
// No performance measurement. Results are exposed on screen (STYLO_SMOKE lines) and via console.log('STYLO_SMOKE …').
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { createStyleSheet, useStyles, useTheme, variants, type StylesOf } from 'stylo-native';
import { dark, light, store } from '../../theme';

// static: createStyleSheet(obj) === obj (same as StyleSheet.create)
const staticInput = { row: { flexDirection: 'row' as const, alignItems: 'center' as const }, gap: { height: 8 } };
const staticSheet = createStyleSheet(staticInput);

const styles = createStyleSheet((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg, padding: t.space.lg },
  card: { backgroundColor: t.colors.card, borderRadius: t.radius.md, padding: t.space.md, marginBottom: t.space.md },
  text: { color: t.colors.fg, fontSize: 14 },
  title: { color: t.colors.fg, fontSize: 18, fontWeight: '700', marginBottom: t.space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  button: variants({
    base: { paddingVertical: t.space.sm, paddingHorizontal: t.space.md, borderRadius: t.radius.sm },
    axes: {
      tone: { primary: { backgroundColor: t.colors.accent }, neutral: { backgroundColor: t.colors.card } },
      disabled: { true: { opacity: 0.4 } },
    },
    defaults: { tone: 'primary' },
  }),
}));

type Sheet = StylesOf<typeof styles>;
type Entry = { theme: 'light' | 'dark' | '?'; s: Sheet; marker: object };
type Check = { name: string; ok: boolean };

function evaluate(entries: readonly Entry[]): Check[] {
  const checks: Check[] = [];
  const push = (name: string, ok: boolean) => checks.push({ name, ok });
  const l1 = entries.find((e) => e.theme === 'light');
  const dIdx = entries.findIndex((e) => e.theme === 'dark');
  const d = dIdx >= 0 ? entries[dIdx] : undefined;
  const l2 = dIdx >= 0 ? entries.slice(dIdx + 1).find((e) => e.theme === 'light') : undefined;

  push('static identity (createStyleSheet(obj) === obj)', (staticSheet as object) === staticInput);
  push('toggle sequence observed (light → dark → light)', !!l1 && !!d && !!l2);
  if (!l1 || !d || !l2) return checks;

  const lightsBefore = entries.slice(0, dIdx).filter((e) => e.theme === 'light');
  push('themed idempotent (same theme → same sheet)', lightsBefore.every((e) => e.s === l1.s));
  push('themed identity swap (dark sheet !== light sheet)', d.s !== l1.s);
  push('themed keys differ across themes (card)', d.s.card !== l1.s.card);
  push('toggle back → same sheet identity', l2.s === l1.s);

  const s = l1.s;
  push('variant identity (same args → same entry)', s.button({ tone: 'neutral' }) === s.button({ tone: 'neutral' }));
  push('variant boolean default false composition', s.button({ tone: 'neutral' }) === s.button({ tone: 'neutral', disabled: false }));
  push('variant defaults (no args === default tone)', s.button() === s.button({ tone: 'primary' }));
  push('variant base + axis merged', s.button({ tone: 'neutral' }).backgroundColor === light.colors.card && s.button({ tone: 'neutral' }).paddingVertical === light.space.sm);
  push('variant boolean true entry', s.button({ disabled: true }).opacity === 0.4);
  push('variant entry differs across themes (tone)', d.s.button({ tone: 'neutral' }) !== s.button({ tone: 'neutral' }));
  return checks;
}

export function SmokeScreen() {
  const s = useStyles(styles);
  const t = useTheme();
  const themeName: Entry['theme'] = t === light ? 'light' : t === dark ? 'dark' : '?';
  const marker = { k: 1 }; // If React Compiler is on, identity is preserved across renders; if off, a new object every render
  const seen = useRef<Entry[]>([]);
  const [result, setResult] = useState<{ checks: Check[]; compilerOn: boolean; renders: number } | null>(null);

  const phase = useRef(0); // 0 waiting for initial light → 1 waiting for dark → 2 waiting for return to light → 3 done. Based on render observation, so independent of device speed
  const finish = () => {
    const entries = seen.current;
    const checks = evaluate(entries);
    const compilerOn = entries.length >= 2 && entries[0].marker === entries[1].marker;
    const info = {
      pass: checks.every((c) => c.ok),
      failed: checks.filter((c) => !c.ok).map((c) => c.name),
      compilerOn,
      renders: entries.length,
      platform: Platform.OS,
      dev: __DEV__,
      hermes: (globalThis as { HermesInternal?: unknown }).HermesInternal != null,
    };
    console.log('STYLO_SMOKE ' + JSON.stringify(info));
    setResult({ checks, compilerOn, renders: entries.length });
  };

  useEffect(() => {
    seen.current.push({ theme: themeName, s, marker });
    if (phase.current === 0 && themeName === 'light') {
      phase.current = 1;
      setTimeout(() => store.set('dark'), 50);
    } else if (phase.current === 1 && themeName === 'dark') {
      phase.current = 2;
      setTimeout(() => store.set('light'), 50);
    } else if (phase.current === 2 && themeName === 'light') {
      phase.current = 3;
      finish();
    }
  });

  useEffect(() => {
    const t = setTimeout(() => {
      if (phase.current !== 3) {
        phase.current = 3;
        finish(); // if the sequence doesn't finish within 10 seconds, judge by the state at that point (surfaces as FAIL)
      }
    }, 10000);
    return () => clearTimeout(t);
  }, []);

  const passed = result ? result.checks.filter((c) => c.ok).length : 0;
  const total = result ? result.checks.length : 0;
  const summary = result === null ? 'STYLO_SMOKE: RUNNING' : `STYLO_SMOKE: ${passed === total ? 'PASS' : 'FAIL'} (${passed}/${total})`;
  const hermes = (globalThis as { HermesInternal?: unknown }).HermesInternal != null;

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={s.title}>stylo-native smoke</Text>
      <View style={s.card}>
        <Text style={s.text}>{summary}</Text>
        <Text style={s.text}>theme: {themeName}</Text>
        <Text style={s.text}>platform: {Platform.OS} · __DEV__: {String(__DEV__)} · hermes: {String(hermes)}</Text>
        <Text style={s.text}>compiler: {result === null ? '?' : result.compilerOn ? 'on' : 'off'} · renders: {result?.renders ?? '?'}</Text>
      </View>
      <View style={[s.card, staticSheet.row]}>
        <Pressable style={s.button({ tone: 'primary' })} onPress={() => store.set(themeName === 'dark' ? 'light' : 'dark')}>
          <Text style={s.text}>toggle theme</Text>
        </Pressable>
        <Pressable style={s.button({ tone: 'neutral' })}>
          <Text style={s.text}>neutral</Text>
        </Pressable>
        <Pressable style={s.button({ disabled: true })} disabled>
          <Text style={s.text}>disabled</Text>
        </Pressable>
      </View>
      <View style={s.card}>
        {result === null ? (
          <Text style={s.text}>running…</Text>
        ) : (
          result.checks.map((c) => (
            <Text key={c.name} style={s.text}>
              {c.ok ? '✓' : '✗'} {c.name}
            </Text>
          ))
        )}
      </View>
    </ScrollView>
  );
}
