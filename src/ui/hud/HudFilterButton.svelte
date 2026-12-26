<script lang="ts">
  interface Props {
    label: string;
    shortLabel?: string;
    count: number;
    variant: 'yellow' | 'accent';
    indicator: 'dot' | 'diamond';
    isActive: boolean;
    title?: string;
    onclick: () => void;
  }

  let { label, shortLabel, count, variant, indicator, isActive, title, onclick }: Props = $props();

  let isEmpty = $derived(count === 0 && !isActive);
  let isLit = $derived(count > 0 || isActive);
  let hasCount = $derived(count > 0);
  let accessibleLabel = $derived(hasCount ? `${label} (${count})` : label);
</script>

<span
  class={[
    'cr-chamfer-wrap cr-filter-wrap shrink-0',
    variant === 'yellow' ? 'cr-variant-yellow' : 'cr-variant-accent',
    isActive && 'is-active',
    isEmpty && 'is-empty',
  ]}
>
  <button
    class={[
      'cr-chamfer-btn cr-filter-btn h-9 inline-flex items-center gap-2 font-cr-display text-xs font-bold tracking-[0.06em] uppercase cursor-pointer whitespace-nowrap',
      variant === 'yellow' ? 'cr-variant-yellow' : 'cr-variant-accent',
      isActive && 'is-active',
      isEmpty && 'is-empty',
      !hasCount && 'no-count',
    ]}
    type="button"
    title={title ?? accessibleLabel}
    aria-label={accessibleLabel}
    aria-pressed={isActive}
    {onclick}
  >
    <span
      class={[
        'inline-block w-2 h-2 shrink-0 transition-[background-color,border-color,box-shadow] duration-150',
        indicator === 'dot' ? 'rounded-full' : 'rotate-45',
        isLit
          ? 'cr-filter-indicator'
          : indicator === 'diamond'
            ? 'border-[1.5px] border-cr-muted bg-transparent'
            : 'bg-cr-dim',
      ]}
      aria-hidden="true"
    ></span>
    <span class={shortLabel && shortLabel !== label ? 'cr-filter-label-full' : 'cr-filter-label-only'}>
      {label}
    </span>
    {#if shortLabel && shortLabel !== label}
      <span class="cr-filter-label-short">{shortLabel}</span>
    {/if}
    {#if hasCount}
      <span
        class={[
          'inline-flex items-center justify-center min-w-[20px] px-1.5 py-0.5 font-cr-mono text-[11px] font-bold leading-none tabular-nums border rounded-[2px] transition-colors duration-150',
          isActive ? 'cr-filter-count-active' : 'cr-filter-count-lit',
        ]}
      >
        {count}
      </span>
    {/if}
  </button>
</span>

<style>
  .cr-variant-yellow {
    --cr-filter-tone: var(--cr-yellow);
    --cr-filter-rgb: var(--cr-yellow-rgb);
    --cr-filter-ink: var(--cr-yellow-ink);
    --cr-filter-active-text: var(--cr-yellow);
    --cr-filter-idle-border: rgba(var(--cr-yellow-rgb), 0.55);
    --cr-filter-hover-border: rgba(var(--cr-yellow-rgb), 0.9);
  }

  .cr-variant-accent {
    --cr-filter-tone: var(--cr-accent);
    --cr-filter-rgb: var(--cr-accent-rgb);
    --cr-filter-ink: var(--cr-bg-deep);
    --cr-filter-active-text: var(--cr-text-bright);
    --cr-filter-idle-border: rgba(var(--cr-accent-rgb), 0.5);
    --cr-filter-hover-border: var(--cr-accent);
  }

  .cr-filter-wrap:not(.is-empty):hover {
    filter: drop-shadow(0 0 8px rgba(var(--cr-filter-rgb), 0.24));
  }

  .cr-filter-wrap.is-active {
    filter: drop-shadow(0 0 10px rgba(var(--cr-filter-rgb), 0.42));
  }

  .cr-filter-btn {
    padding: 0 10px 0 12px;
    --cr-chamfer-border: var(--cr-filter-idle-border);
    --cr-chamfer-bg: color-mix(in srgb, var(--cr-filter-tone) 7%, var(--cr-bg-drawer));
    color: color-mix(in srgb, var(--cr-filter-tone) 92%, var(--cr-text));
  }

  .cr-filter-btn.no-count {
    padding: 0 12px;
  }

  .cr-filter-label-short {
    display: none;
  }

  .cr-filter-btn:hover {
    --cr-chamfer-border: var(--cr-filter-hover-border);
    --cr-chamfer-bg: color-mix(in srgb, var(--cr-filter-tone) 15%, var(--cr-bg-drawer));
    color: var(--cr-filter-tone);
  }

  .cr-filter-btn.is-empty {
    --cr-chamfer-border: var(--cr-border);
    --cr-chamfer-bg: var(--cr-bg-drawer);
    color: var(--cr-text-muted);
  }

  .cr-filter-btn.is-empty:hover {
    --cr-chamfer-border: var(--cr-border-muted);
    --cr-chamfer-bg: var(--cr-bg-surface);
    color: var(--cr-text-secondary);
  }

  .cr-filter-btn.is-active {
    --cr-stroke: 2px;
    --cr-chamfer-border: var(--cr-filter-tone);
    --cr-chamfer-bg: color-mix(in srgb, var(--cr-filter-tone) 20%, var(--cr-bg-drawer));
    color: var(--cr-filter-active-text);
  }

  .cr-filter-indicator {
    background: var(--cr-filter-tone);
    box-shadow: 0 0 6px rgba(var(--cr-filter-rgb), 0.7);
  }

  .cr-filter-count-lit {
    background: rgba(var(--cr-filter-rgb), 0.16);
    border-color: rgba(var(--cr-filter-rgb), 0.45);
    color: var(--cr-filter-tone);
  }

  .cr-filter-count-active {
    background: var(--cr-filter-tone);
    border-color: var(--cr-filter-tone);
    color: var(--cr-filter-ink);
  }

  @container hud (max-width: 859px) {
    .cr-filter-btn {
      padding: 0 9px 0 10px;
      gap: 7px;
    }

    .cr-filter-btn.no-count {
      padding: 0 10px;
    }

    .cr-filter-label-full {
      display: none;
    }

    .cr-filter-label-short {
      display: inline;
    }
  }

  @container hud (max-width: 639px) {
    .cr-filter-btn {
      padding: 0 8px;
      gap: 6px;
    }

    .cr-filter-btn.no-count {
      width: 36px;
      padding: 0;
      justify-content: center;
      gap: 0;
    }

    .cr-filter-label-only,
    .cr-filter-label-short {
      display: none;
    }
  }
</style>
