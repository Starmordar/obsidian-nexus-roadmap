<script lang="ts">
  interface Props {
    canOpenMatchedNote: boolean;
    noteShortcutLabel: string;
    summary: string;
  }

  let { canOpenMatchedNote, noteShortcutLabel, summary }: Props = $props();
</script>

<div class="px-3.5 py-2 border-t border-cr-border bg-cr-drawer flex items-center justify-between gap-4 font-cr-mono text-[11px] text-cr-secondary">
  <div class="flex items-center gap-3.5 flex-wrap">
    <span class="inline-flex items-center gap-1.5">
      <span class="px-1.5 py-0.5 bg-cr-surface border border-cr-border-muted rounded-[2px] text-cr-text text-[10.5px] font-semibold leading-none">
        ↑↓
      </span>
      <span>Navigate</span>
    </span>
    <span class="inline-flex items-center gap-1.5">
      <span class="px-1.5 py-0.5 bg-cr-surface border border-cr-border-muted rounded-[2px] text-cr-text text-[10.5px] font-semibold leading-none">
        ↵
      </span>
      <span>Jump</span>
    </span>
    {#if canOpenMatchedNote}
      <span class="inline-flex items-center gap-1.5 text-cr-accent">
        <span class="px-1.5 py-0.5 bg-cr-surface border border-cr-accent/55 rounded-[2px] text-cr-accent text-[10.5px] font-semibold leading-none">
          {noteShortcutLabel}
        </span>
        <span>Preview note</span>
      </span>
    {/if}
    <span class="inline-flex items-center gap-1.5">
      <span class="px-1.5 py-0.5 bg-cr-surface border border-cr-border-muted rounded-[2px] text-cr-text text-[10.5px] font-semibold leading-none">
        Tab
      </span>
      <span>Filter</span>
    </span>
    <span class="inline-flex items-center gap-1.5">
      <span class="px-1.5 py-0.5 bg-cr-surface border border-cr-border-muted rounded-[2px] text-cr-text text-[10.5px] font-semibold leading-none">
        Esc
      </span>
      <span>Close</span>
    </span>
  </div>

  <span class="text-[10.5px] text-cr-muted tabular-nums shrink-0">{summary}</span>
</div>
