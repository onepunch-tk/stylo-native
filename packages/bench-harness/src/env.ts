import Constants from 'expo-constants';
import { version as reactVersion } from 'react';
import { Platform } from 'react-native';
import type { BenchEnv } from './types';

type HermesInternalT = {
  getRuntimeProperties?: () => Record<string, unknown>;
  getInstrumentedStats?: () => Record<string, unknown>;
};
const hermes = (globalThis as { HermesInternal?: HermesInternalT }).HermesInternal;

/** Stats reduced to numeric keys when available, otherwise null (V5·H5: pre-check for Hermes V1 availability). */
export function hermesStats(): Record<string, number> | null {
  if (hermes === undefined || typeof hermes.getInstrumentedStats !== 'function') return null;
  const raw = hermes.getInstrumentedStats();
  const out: Record<string, number> = {};
  for (const k of Object.keys(raw)) {
    const v = raw[k];
    if (typeof v === 'number') out[k] = v;
  }
  return out;
}
export function statsDelta(a: Record<string, number> | null, b: Record<string, number> | null): Record<string, number> | null {
  if (a === null || b === null) return null;
  const out: Record<string, number> = {};
  for (const k of Object.keys(b)) if (k in a) out[k] = b[k] - a[k];
  return out;
}

export function collectEnv(compilerOn: boolean | null): BenchEnv {
  const c = Platform.constants as unknown as Record<string, unknown>;
  const os: Record<string, unknown> = {};
  for (const k of ['systemName', 'osVersion', 'interfaceIdiom', 'Model', 'Brand', 'Release', 'Manufacturer', 'isTesting']) {
    if (k in c) os[k] = c[k];
  }
  const rnv = c.reactNativeVersion as { major: number; minor: number; patch: number; prerelease?: string | null } | undefined;
  const stats = hermesStats();
  return {
    platform: Platform.OS,
    os,
    deviceName: Constants.deviceName ?? null,
    executionEnvironment: (Constants.executionEnvironment as string | undefined) ?? null,
    rn: rnv ? `${rnv.major}.${rnv.minor}.${rnv.patch}${rnv.prerelease ? '-' + rnv.prerelease : ''}` : 'unknown',
    react: reactVersion,
    expo: (require('expo/package.json') as { version: string }).version,
    hermes: hermes !== undefined && typeof hermes.getRuntimeProperties === 'function' ? hermes.getRuntimeProperties() : null,
    newArch: (globalThis as { nativeFabricUIManager?: unknown }).nativeFabricUIManager != null,
    dev: __DEV__,
    compilerOn,
    commit: process.env.EXPO_PUBLIC_BENCH_COMMIT ?? null,
    statsKeys: stats === null ? null : Object.keys(stats),
  };
}
