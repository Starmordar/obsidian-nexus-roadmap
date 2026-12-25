import { CYBERPUNK_THEME } from './cyberpunk-theme.ts';
import type { GraphTheme } from './theme-types.ts';

const DEFAULT_THEME_ID = CYBERPUNK_THEME.id;
const DEFAULT_THEME = CYBERPUNK_THEME;

const THEME_REGISTRY = new Map<string, GraphTheme>([
  [CYBERPUNK_THEME.id, CYBERPUNK_THEME],
]);

function getThemeById(themeId?: string | null): GraphTheme {
  if (!themeId) return DEFAULT_THEME;

  return THEME_REGISTRY.get(themeId) ?? DEFAULT_THEME;
}

function getAvailableThemes(): GraphTheme[] {
  return [...THEME_REGISTRY.values()];
}

function registerTheme(theme: GraphTheme): void {
  THEME_REGISTRY.set(theme.id, theme);
}

export {
  DEFAULT_THEME,
  DEFAULT_THEME_ID,
  getAvailableThemes,
  getThemeById,
  registerTheme,
};
