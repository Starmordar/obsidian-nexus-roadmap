<script lang="ts">
  interface Props {
    isOpen: boolean;
    onToggle: () => void;
  }

  let { isOpen, onToggle }: Props = $props();
</script>

<span class={['cr-chamfer-wrap cr-drawer-wrap shrink-0', isOpen && 'is-open']}>
  <button
    class={[
      'cr-chamfer-btn cr-drawer-btn w-9 h-9 flex items-center justify-center cursor-pointer shrink-0',
      isOpen && 'is-open',
    ]}
    type="button"
    title={isOpen ? 'Hide Inspector' : 'Show Inspector'}
    aria-label={isOpen ? 'Hide Inspector' : 'Show Inspector'}
    aria-expanded={isOpen}
    onclick={onToggle}
  >
    <svg
      viewBox="0 0 24 24"
      class="w-[17px] h-[17px]"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <line x1="15" y1="4" x2="15" y2="20" />
      {#if isOpen}
        <rect
          x="15"
          y="4"
          width="6"
          height="16"
          fill="currentColor"
          fill-opacity="0.28"
          stroke="none"
        />
      {/if}
    </svg>
  </button>
</span>

<style>
  .cr-drawer-wrap:hover {
    filter: drop-shadow(0 0 8px rgba(var(--cr-accent-rgb), 0.22));
  }

  .cr-drawer-btn {
    --cr-chamfer-border: var(--cr-border);
    --cr-chamfer-bg: var(--cr-bg-surface);
    color: var(--cr-text-secondary);
  }

  .cr-drawer-btn:hover {
    --cr-chamfer-border: var(--cr-accent);
    --cr-chamfer-bg: var(--cr-bg-surface-hover);
    color: var(--cr-accent);
  }

  .cr-drawer-btn.is-open {
    --cr-chamfer-border: rgba(var(--cr-accent-rgb), 0.6);
    --cr-chamfer-bg: color-mix(in srgb, var(--cr-accent) 11%, var(--cr-bg-drawer));
    color: var(--cr-accent);
  }

  .cr-drawer-btn.is-open:hover {
    --cr-chamfer-border: var(--cr-accent);
    --cr-chamfer-bg: color-mix(in srgb, var(--cr-accent) 18%, var(--cr-bg-drawer));
    color: var(--cr-text-bright);
  }
</style>
