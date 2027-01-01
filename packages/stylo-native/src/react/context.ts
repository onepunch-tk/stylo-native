import { createContext } from 'react';
import type { Context } from 'react';
import { G } from '../core/global';
import type { ThemeHandle } from '../core/global';

let ctx = G.context as Context<ThemeHandle | null> | undefined;
if (ctx === undefined) {
  ctx = createContext<ThemeHandle | null>(null);
  ctx.displayName = 'StyloThemeContext';
  G.context = ctx;
}
/** class component: static contextType. Value type is ThemeHandle | null */
export const ThemeContext: Context<ThemeHandle | null> = ctx;
