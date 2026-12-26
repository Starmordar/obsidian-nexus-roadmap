<script lang="ts">
  interface Props {
    canOpenMatchedNote: boolean;
    noteShortcutLabel: string;
    summary: string;
  }

  let { canOpenMatchedNote, noteShortcutLabel, summary }: Props = $props();
</script>

{#snippet keyHint(kbd: string, label: string, accent = false)}
  <span class={['inline-flex items-center gap-1.5', accent && 'text-cr-accent']}>
    <span
      class={[
        'px-1.5 py-0.5 bg-cr-surface border rounded-[2px] text-[10.5px] font-semibold leading-none',
        accent
          ? 'border-cr-accent/55 text-cr-accent'
          : 'border-cr-border-muted text-cr-text',
      ]}
    >
      {kbd}
    </span>
    <span>{label}</span>
  </span>
{/snippet}

<div
  class="px-3.5 py-2 border-t border-cr-border bg-cr-drawer flex items-center justify-between gap-4 font-cr-mono text-[11px] text-cr-secondary"
>
  <div class="flex items-center gap-3.5 flex-wrap">
    {@render keyHint('↑↓', 'Navigate')}
    {@render keyHint('↵', 'Jump')}
    {#if canOpenMatchedNote}
      {@render keyHint(noteShortcutLabel, 'Preview note', true)}
    {/if}
    {@render keyHint('Tab', 'Filter')}
    {@render keyHint('Esc', 'Close')}
  </div>

  <span class="text-[10.5px] text-cr-muted tabular-nums shrink-0">{summary}</span>
</div>
