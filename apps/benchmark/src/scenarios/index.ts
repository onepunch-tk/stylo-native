// Benchmark harness entry point. Scenarios are registered in this array (App.tsx selects by id and renders).
import type { ComponentType } from 'react';
import { BenchScreen } from './bench/BenchScreen';
import { SmokeScreen } from './smoke/SmokeScreen';

export interface Scenario {
  readonly id: string;
  readonly title: string;
  readonly Component: ComponentType;
}

export const scenarios: readonly Scenario[] = [
  { id: 'smoke', title: 'Smoke', Component: SmokeScreen },
  { id: 'bench', title: 'Bench', Component: BenchScreen },
];
