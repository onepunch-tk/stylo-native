// Benchmark result schema (app → one STYLO_BENCH line → collect.mjs → <app>/results/*.json)
export interface Sample {
  round: number;
  /** Per-scenario metric name → value (ms | ns | bytes). primary is the comparison basis */
  metrics: Record<string, number>;
  /** Per-step values for staged scenarios (S3 tick·S4 flip·S5 switch) */
  steps?: number[];
  /** HermesInternal.getInstrumentedStats() delta (before/after run). null if unavailable */
  alloc: Record<string, number> | null;
  /** Correctness check (for comparing compiler on/off) */
  check: boolean;
  note?: string;
}
export interface ImplOut {
  label: string;
  samples: Sample[];
}
export interface Compare {
  target: string;
  baseline: string;
  metric: string;
  /** Review gate number or hypothesis number */
  tag: string;
}
export interface BenchEnv {
  platform: string;
  os: Record<string, unknown>;
  deviceName: string | null;
  executionEnvironment: string | null;
  rn: string;
  react: string;
  expo: string;
  hermes: Record<string, unknown> | null;
  newArch: boolean;
  dev: boolean;
  compilerOn: boolean | null;
  commit: string | null;
  statsKeys: string[] | null;
}
export interface ScenarioLine {
  v: 1;
  scenario: string;
  title: string;
  unit: string;
  primary: string;
  lowerIsBetter: true;
  config: { warmup: number; rounds: number };
  compare: Compare[];
  env: BenchEnv;
  impls: Record<string, ImplOut>;
  startedAt: string;
  durationMs: number;
}
