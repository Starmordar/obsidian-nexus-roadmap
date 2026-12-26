<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title: string;
    ariaLabel?: string;
    isActive: boolean;
    ariaMode?: 'pressed' | 'expanded';
    paddingClass?: string;
    onclick: () => void;
    children: Snippet;
  }

  let {
    title,
    ariaLabel,
    isActive,
    ariaMode = 'pressed',
    paddingClass = '',
    onclick,
    children,
  }: Props = $props();
</script>

<span class={['cr-chamfer-wrap cr-icon-wrap shrink-0', isActive && 'is-active']}>
  <button
    class={[
      'cr-chamfer-btn cr-icon-btn w-9 h-9 flex items-center justify-center cursor-pointer shrink-0',
      paddingClass,
      isActive && 'is-active',
    ]}
    type="button"
    {title}
    aria-label={ariaLabel ?? title}
    aria-pressed={ariaMode === 'pressed' ? isActive : undefined}
    aria-expanded={ariaMode === 'expanded' ? isActive : undefined}
    {onclick}
  >
    {@render children()}
  </button>
</span>

<style>
  .cr-icon-wrap:hover {
    filter: drop-shadow(0 0 8px rgba(var(--cr-accent-rgb), 0.22));
  }
  .cr-icon-btn {
    --cr-chamfer-border: var(--cr-border);
    --cr-chamfer-bg: var(--cr-bg-surface);
    color: var(--cr-text-secondary);
  }
  .cr-icon-btn:hover {
    --cr-chamfer-border: var(--cr-accent);
    --cr-chamfer-bg: var(--cr-bg-surface-hover);
    color: var(--cr-accent);
  }
  .cr-icon-btn.is-active {
    --cr-chamfer-border: rgba(var(--cr-accent-rgb), 0.6);
    --cr-chamfer-bg: color-mix(in srgb, var(--cr-accent) 11%, var(--cr-bg-drawer));
    color: var(--cr-accent);
  }
  .cr-icon-btn.is-active:hover {
    --cr-chamfer-border: var(--cr-accent);
    --cr-chamfer-bg: color-mix(in srgb, var(--cr-accent) 18%, var(--cr-bg-drawer));
    color: var(--cr-text-bright);
  }
</style>
