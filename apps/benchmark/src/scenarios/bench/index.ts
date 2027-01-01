import type { BenchScenario } from 'bench-harness';
import { H10, H11, H12, H7 } from './micro';
import { S1 } from './s1-creation';
import { S2 } from './s2-mount';
import { S3, S3p, S3t } from './s3-rerender';
import { S4 } from './s4-variant';
import { S5 } from './s5-theme';
import { S7 } from './s7-retention';
import { S8 } from './s8-startup';
import { S9 } from './s9-dedupe90';
import { S10 } from './s10-reanimated';
import { S11 } from './s11-nav-stack';

// S9 goes last: each run clears the registry (definitions·store) via __resetForTests(), so module-scope defs of scenarios that run afterward end up outside the registry,
// and releaseTheme's slot cleanup (which traverses the registry) can no longer reach them. Render correctness is maintained by slot.handle comparison (see S9→S5 check), but S7 retention measurement is distorted.
export const benchScenarios: readonly BenchScenario[] = [S1, S8, S2, S3, S3p, S3t, S4, S5, S7, H7, H10, H11, H12, S10, S11, S9];
