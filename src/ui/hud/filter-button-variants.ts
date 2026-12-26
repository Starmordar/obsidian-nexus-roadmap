type HudFilterVariant = 'yellow' | 'accent';

interface FilterVariantTokens {
  tone: string;
  rgb: string;
  ink: string;
  activeText: string;
  idleBorder: string;
  hoverBorder: string;
}

const FILTER_VARIANT_TOKENS: Record<HudFilterVariant, FilterVariantTokens> = {
  yellow: {
    tone: 'var(--cr-yellow)',
    rgb: 'var(--cr-yellow-rgb)',
    ink: 'var(--cr-yellow-ink)',
    activeText: 'var(--cr-yellow)',
    idleBorder: 'rgba(var(--cr-yellow-rgb), 0.55)',
    hoverBorder: 'rgba(var(--cr-yellow-rgb), 0.9)',
  },
  accent: {
    tone: 'var(--cr-accent)',
    rgb: 'var(--cr-accent-rgb)',
    ink: 'var(--cr-bg-deep)',
    activeText: 'var(--cr-text-bright)',
    idleBorder: 'rgba(var(--cr-accent-rgb), 0.5)',
    hoverBorder: 'var(--cr-accent)',
  },
};

export { FILTER_VARIANT_TOKENS };
export type { FilterVariantTokens, HudFilterVariant };
