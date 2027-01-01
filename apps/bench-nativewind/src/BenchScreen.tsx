// Benchmark screen: run scenarios (all/individual), show progress, expose STYLO_BENCH lines. Automatically runs when EXPO_PUBLIC_BENCH_AUTORUN=1, and runs a subset when EXPO_PUBLIC_BENCH_ONLY=S4,S5.
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BenchHost, benchHost, collectEnv, emit, lines, median, runScenario, subscribe, type Progress, type ScenarioLine } from 'bench-harness';
import { benchScenarios } from './scenarios';

const AUTORUN = process.env.EXPO_PUBLIC_BENCH_AUTORUN === '1';
const ONLY = (process.env.EXPO_PUBLIC_BENCH_ONLY ?? '').split(',').filter(Boolean);
const selected = ONLY.length > 0 ? benchScenarios.filter((s) => ONLY.includes(s.id)) : benchScenarios;

function summarize(r: ScenarioLine): string {
  return Object.keys(r.impls)
    .map((k) => `${k}=${median(r.impls[k].samples.map((s) => s.metrics[r.primary])).toFixed(2)}`)
    .join(' ');
}

export function BenchScreen() {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const [, setTick] = useState(0);
  const marker = { k: 1 }; // when compiler is on, identity is preserved across renders
  const prev = useRef<object | null>(null);
  const compilerOn = useRef<boolean | null>(null);
  useEffect(() => {
    if (prev.current !== null && compilerOn.current === null) compilerOn.current = prev.current === marker;
    prev.current = marker;
  });
  useEffect(() => subscribe(() => setTick((t) => t + 1)), []);

  const run = async (ids: readonly string[]) => {
    if (running) return;
    setRunning(true);
    setDone([]);
    emit('STYLO_BENCH_START ' + JSON.stringify({ env: collectEnv(compilerOn.current), scenarios: ids }));
    for (const id of ids) {
      const sc = benchScenarios.find((s) => s.id === id)!;
      const r = await runScenario(sc, compilerOn.current, setProgress);
      emit('STYLO_BENCH ' + JSON.stringify(r));
      setDone((d) => [...d, `${r.scenario} [${r.unit}, ${r.primary}] ${summarize(r)} checks=${Object.values(r.impls).every((i) => i.samples.every((s) => s.check)) ? 'ok' : 'FAIL'}`]);
    }
    emit('STYLO_BENCH_DONE ' + JSON.stringify({ count: ids.length }));
    setProgress(null);
    setRunning(false);
  };

  useEffect(() => {
    if (!AUTORUN) return;
    const t = setTimeout(() => run(selected.map((s) => s.id)), 1500);
    return () => clearTimeout(t);
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingVertical: 6 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Pressable onPress={() => run(selected.map((s) => s.id))} style={{ backgroundColor: '#0066ff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4 }}>
            <Text style={{ color: '#fff' }}>Run all{ONLY.length > 0 ? ` (${ONLY.join(',')})` : ''}</Text>
          </Pressable>
          {benchScenarios.map((s) => (
            <Pressable key={s.id} onPress={() => run([s.id])} style={{ backgroundColor: '#eee', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
              <Text>{s.id}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ fontSize: 11, marginTop: 4 }}>
          STYLO_BENCH_STATUS: {running ? `running ${progress?.scenario ?? ''} round ${progress ? progress.round + 1 : 0}/${progress?.totalRounds ?? 0} impl ${progress?.impl ?? ''}` : 'idle'} · dev {String(__DEV__)} · host {benchHost ?? 'none'} · lines {lines.length}
        </Text>
        {done.map((d) => (
          <Text key={d} style={{ fontSize: 10 }}>
            {d}
          </Text>
        ))}
      </View>
      <View style={{ flex: 1 }}>
        <BenchHost />
      </View>
      <ScrollView style={{ maxHeight: 60 }}>
        <Text selectable style={{ fontSize: 8 }}>
          {lines.join('\n')}
        </Text>
      </ScrollView>
    </View>
  );
}
