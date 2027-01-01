// H13: Compare tsc --extendedDiagnostics (check time·instantiations) against the StyleSheet.create version in a synthetic project of 500 sheets × 3 themes.
//   node scripts/h13-tsc.mjs [runs=3] [--max-ratio <n>]  → run each version runs times and print result JSON to stdout
//   --max-ratio: adds ratio = median(d.checkTime) / median(a.checkTime) to the JSON, and if it exceeds n writes the reason to stderr and exits 1
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = process.env.H13_DIR ?? join(ROOT, 'apps/benchmark/.h13');
const argv = process.argv.slice(2);
const maxIdx = argv.indexOf('--max-ratio');
const MAX_RATIO = maxIdx === -1 ? undefined : Number(argv[maxIdx + 1]);
if (maxIdx !== -1 && !(MAX_RATIO > 0)) {
  console.error('h13-tsc: --max-ratio needs a positive number');
  process.exit(2);
}
const positional = maxIdx === -1 ? argv : argv.filter((_, i) => i !== maxIdx && i !== maxIdx + 1);
const RUNS = Number(positional[0] ?? 3);
const SHEETS = 500;
const KEYS = 10;
const TSC = join(ROOT, 'node_modules/.bin/tsc');

function keys(themed) {
  const ks = [];
  for (let k = 0; k < KEYS; k++) {
    const bg = themed ? (k % 2 ? 't.colors.accent' : 't.colors.card') : k % 2 ? "'#0066ff'" : "'#f2f2f2'";
    ks.push(`k${k}: { padding: ${k}, backgroundColor: ${bg}, flexDirection: 'row' as const }`);
  }
  return ks.join(', ');
}
function gen(kind) {
  const dir = join(OUT, kind);
  mkdirSync(dir, { recursive: true });
  let src = kind === 'a'
    ? "import { StyleSheet, View } from 'react-native';\n"
    : "import { View } from 'react-native';\nimport { createStyleSheet, defineThemes, useStyles } from 'stylo-native';\n" +
      "interface AppTheme { colors: { card: string; accent: string; fg: string }; space: { sm: number } }\n" +
      "declare module 'stylo-native' { interface StyloTheme extends AppTheme {} }\n" +
      "const light: AppTheme = { colors: { card: '#f2f2f2', accent: '#0066ff', fg: '#111' }, space: { sm: 4 } };\n" +
      "export const { handles, store } = defineThemes({ light, dark: light, dim: light }, 'light');\n";
  for (let i = 0; i < SHEETS; i++) {
    if (kind === 'a') src += `const s${i} = StyleSheet.create({ ${keys(false)} });\nexport function C${i}() { return <View style={[s${i}.k0, s${i}.k${i % KEYS}]} />; }\n`;
    else src += `const s${i} = createStyleSheet((t) => ({ ${keys(true)} }));\nexport function C${i}() { const s = useStyles(s${i}); return <View style={[s.k0, s.k${i % KEYS}]} />; }\n`;
  }
  writeFileSync(join(dir, 'sheets.tsx'), src);
  writeFileSync(
    join(dir, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          strict: true, jsx: 'react-jsx', module: 'ESNext', moduleResolution: 'Bundler', target: 'ES2022', lib: ['ES2022'],
          noEmit: true, skipLibCheck: true, types: [], customConditions: ['react-native'],
          paths: {
            'react-native': [join(ROOT, 'node_modules/react-native')],
            react: [join(ROOT, 'node_modules/@types/react')],
            'react/jsx-runtime': [join(ROOT, 'node_modules/@types/react/jsx-runtime')],
            'stylo-native': [join(ROOT, 'packages/stylo-native/lib/typescript/commonjs/index.d.ts')],
          },
        },
        files: ['sheets.tsx'],
      },
      null,
      2,
    ),
  );
  return dir;
}
function run(dir) {
  const out = execFileSync(TSC, ['-p', dir, '--extendedDiagnostics'], { encoding: 'utf8' });
  const pick = (name) => Number((out.match(new RegExp(name + ':\\s+([\\d.]+)')) ?? [])[1]);
  return { checkTime: pick('Check time'), totalTime: pick('Total time'), instantiations: pick('Instantiations'), types: pick('Types'), memoryK: pick('Memory used') };
}
function median(xs) {
  const s = [...xs].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const result = {};
for (const kind of ['a', 'd']) {
  const dir = gen(kind);
  result[kind] = [];
  for (let r = 0; r < RUNS; r++) result[kind].push(run(dir));
}
const out = { sheets: SHEETS, keys: KEYS, themes: 3, runs: RUNS, tsc: execFileSync(TSC, ['-v'], { encoding: 'utf8' }).trim(), result };
if (MAX_RATIO !== undefined) {
  out.ratio = Number((median(result.d.map((r) => r.checkTime)) / median(result.a.map((r) => r.checkTime))).toFixed(3));
  out.maxRatio = MAX_RATIO;
}
console.log(JSON.stringify(out, null, 1));
if (MAX_RATIO !== undefined && out.ratio > MAX_RATIO) {
  console.error(`h13-tsc: check time ratio ${out.ratio} exceeds --max-ratio ${MAX_RATIO}`);
  process.exit(1);
}
