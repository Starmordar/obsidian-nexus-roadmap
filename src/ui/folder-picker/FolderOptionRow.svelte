<script lang="ts">
  import type { VaultFolderOption } from '../../model/roadmap-types.ts';

  interface Props {
    option: VaultFolderOption;
    isActive: boolean;
    isHighlighted: boolean;
    onHover: () => void;
    onSelect: () => void;
  }

  let { option, isActive, isHighlighted, onHover, onSelect }: Props = $props();
</script>

<button
  data-highlighted={isHighlighted ? 'true' : 'false'}
  class={[
    'w-full text-left py-[7px] px-2.5 rounded-cr-btn shadow-none text-cr-text cursor-pointer h-auto flex flex-col gap-0.5 transition-[background-color,border-color] duration-120 border',
    isHighlighted
      ? 'bg-cr-accent/14 border-cr-accent/60'
      : isActive
        ? 'bg-cr-surface/75 border-cr-border'
        : 'bg-transparent border-transparent',
  ]}
  type="button"
  role="option"
  aria-selected={isActive}
  onmouseenter={onHover}
  onclick={onSelect}
>
  <div class="flex items-center justify-between gap-2 w-full">
    <span
      class={[
        'font-cr-display text-[13px] font-bold tracking-[0.04em] uppercase truncate',
        isActive && 'text-cr-accent',
      ]}
    >
      {option.name}
    </span>
    {#if isActive || option.roadmapCount > 0}
      <div class="flex items-center gap-1.5 shrink-0">
        {#if isActive}
          <span class="font-cr-mono text-[9.5px] font-bold px-[5px] py-px border border-cr-yellow/70 bg-cr-yellow/14 text-cr-yellow shrink-0">
            ACTIVE
          </span>
        {/if}
        {#if option.roadmapCount > 0}
          <span class="font-cr-mono text-[9.5px] font-bold px-[5px] py-px border border-cr-accent/50 bg-cr-accent/10 text-cr-accent shrink-0">
            {option.roadmapCount} MAP{option.roadmapCount === 1 ? '' : 'S'}
          </span>
        {/if}
      </div>
    {/if}
  </div>
  <div class="font-cr-mono text-[10px] text-cr-muted truncate w-full">{option.path}</div>
</button>
