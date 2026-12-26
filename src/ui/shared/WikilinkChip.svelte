<script lang="ts">
  import UiIcon from './UiIcon.svelte';

  interface Props {
    label: string;
    previewTitle?: string;
    openTitle?: string;
    onPreview: (event: MouseEvent) => void;
    onOpenExternal: (event: MouseEvent) => void;
  }

  let {
    label,
    previewTitle = 'Click to preview · Cmd/Ctrl+Click to open in Obsidian',
    openTitle = 'Open note in Obsidian',
    onPreview,
    onOpenExternal,
  }: Props = $props();
</script>

<div class="inline-flex items-stretch max-w-full min-w-0">
  <button
    class="inline-flex items-center gap-1.5 py-[3px] px-2 bg-cr-drawer border border-cr-border border-r-0 font-cr-mono text-[11px] text-cr-accent rounded-l-[2px] rounded-r-none cursor-pointer shadow-none h-auto text-left min-w-0 max-w-full hover:bg-cr-surface-hover hover:border-cr-accent"
    type="button"
    title={previewTitle}
    onclick={onPreview}
  >
    <UiIcon name="note" className="w-3 h-3 shrink-0 opacity-80" />
    <span class="truncate">{label}</span>
  </button>
  <button
    class="shrink-0 py-[3px] px-1.5 bg-cr-deep border border-cr-border text-cr-muted font-cr-mono text-[10px] rounded-r-[2px] rounded-l-none cursor-pointer shadow-none h-auto hover:bg-cr-surface-hover hover:border-cr-accent hover:text-cr-accent"
    type="button"
    title={openTitle}
    aria-label={openTitle}
    onclick={onOpenExternal}
  >
    ↗
  </button>
</div>
