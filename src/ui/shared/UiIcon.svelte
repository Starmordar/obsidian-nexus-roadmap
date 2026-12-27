<script lang="ts">
  type UiIconName =
    | 'search'
    | 'note'
    | 'close'
    | 'eye'
    | 'eye-off'
    | 'check'
    | 'circle'
    | 'chevron-down'
    | 'hexagon'
    | 'panel-right';

  interface Props {
    name: UiIconName;
    className?: string;
    strokeWidth?: number;
    filled?: boolean;
  }

  let { name, className = 'w-4 h-4 shrink-0', strokeWidth = 2, filled = false }: Props = $props();
</script>

{#if name === 'hexagon'}
  <svg
    viewBox="0 0 16 16"
    class={className}
    fill="rgba(158, 206, 106, 0.22)"
    stroke="currentColor"
    stroke-width="1.6"
    aria-hidden="true"
  >
    <polygon points="8,1.5 14,4.8 14,11.2 8,14.5 2,11.2 2,4.8" />
  </svg>
{:else}
  <svg
    viewBox="0 0 24 24"
    class={className}
    fill="none"
    stroke="currentColor"
    stroke-width={strokeWidth}
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {#if name === 'search'}
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35" />
    {:else if name === 'note'}
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="9" y1="13" x2="15" y2="13" />
      <line x1="9" y1="17" x2="13" y2="17" />
    {:else if name === 'close'}
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    {:else if name === 'eye'}
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    {:else if name === 'eye-off'}
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    {:else if name === 'check'}
      <path d="M5 13l4 4L19 7" />
    {:else if name === 'circle'}
      <circle cx="12" cy="12" r="7" />
    {:else if name === 'chevron-down'}
      <path d="m6 9 6 6 6-6" />
    {:else if name === 'panel-right'}
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <line x1="15" y1="4" x2="15" y2="20" />
      {#if filled}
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
    {/if}
  </svg>
{/if}
