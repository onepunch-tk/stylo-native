// Result output: one console.log line (Metro/logcat/os_log) + screen buffer + (if EXPO_PUBLIC_BENCH_HOST is set) HTTP POST → collect.mjs serve
const HOST = process.env.EXPO_PUBLIC_BENCH_HOST; // e.g. 192.168.0.10:8765 (inlined at bundle time)
const listeners = new Set<(lines: readonly string[]) => void>();
export const lines: string[] = [];

export function emit(line: string): void {
  console.log(line);
  lines.push(line);
  listeners.forEach((l) => l(lines));
  if (HOST) {
    fetch(`http://${HOST}/bench`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: line }).catch(() => {});
  }
}
export function subscribe(l: (lines: readonly string[]) => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
export const benchHost = HOST ?? null;
