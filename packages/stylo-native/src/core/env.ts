// The dev/release split reads `__DEV__` directly in each module (defined by Metro / the RN Jest preset; other bundlers must define it via DefinePlugin or similar).
/** True only under Metro dev (HMR). False in Jest/Node/ESM. The sole criterion for distinguishing a defineThemes re-run due to HMR from a mistake (W8). */
export function hasModuleHot(): boolean {
  try {
    return (
      typeof module !== 'undefined' &&
      module != null &&
      (module as unknown as { hot?: unknown }).hot != null
    );
  } catch {
    return false;
  }
}
