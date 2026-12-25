import {
  CYBERPUNK_REVIEW_THEME,
  getCyberpunkStatusTheme,
  getCyberpunkTrunkRibbonProfile,
} from '../theme/cyberpunk-theme.ts';
import type { StatusThemeOptions } from '../theme/theme-types.ts';

const SVG_FILTER_IDS = {
  cyanGlow: 'cr-cyan-glow',
  emeraldGlow: 'cr-emerald-glow',
  violetGlow: 'cr-violet-glow',
  yellowGlow: 'cr-yellow-glow',
  outerOrbitArc: 'cr-outer-orbit-arc',
};

const REVIEW_THEME = CYBERPUNK_REVIEW_THEME;
const getStatusTheme = getCyberpunkStatusTheme;
const getTrunkRibbonProfile = getCyberpunkTrunkRibbonProfile;

export {
  REVIEW_THEME,
  SVG_FILTER_IDS,
  getStatusTheme,
  getTrunkRibbonProfile,
};
export type { StatusThemeOptions };
