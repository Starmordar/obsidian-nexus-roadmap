<script lang="ts">
  import type { LinkedNoteGroup } from '../../../model/roadmap-types.ts';

  interface NoteRow {
    group: LinkedNoteGroup;
    isSelected: boolean;
    refCount: number;
    refLabel: string;
  }

  interface Props {
    rows: NoteRow[];
    reviewTag: string;
    onSelect: (event: MouseEvent, group: LinkedNoteGroup) => void;
  }

  let { rows, reviewTag, onSelect }: Props = $props();
</script>

<div
  class="cr-note-switcher shrink-0 flex flex-col gap-1.5 max-h-[176px] overflow-y-auto pr-0.5"
  role="listbox"
  aria-label="Linked notes"
>
  {#each rows as { group, isSelected, refCount, refLabel } (group.notePath)}
    <button
      class={[
        'w-full shrink-0 flex items-center justify-between gap-2 py-2 px-2.5 text-left border rounded-[2px] cursor-pointer shadow-none h-auto transition-[border-color,background-color,color] duration-150',
        isSelected
          ? 'border-cr-accent bg-cr-surface-selected text-cr-bright'
          : 'border-cr-border bg-cr-surface/80 text-cr-secondary hover:border-cr-accent/60 hover:bg-cr-surface-hover hover:text-cr-text',
      ]}
      type="button"
      role="option"
      aria-selected={isSelected}
      title="Click to preview · Cmd/Ctrl+Click to open in Obsidian"
      onclick={event => onSelect(event, group)}
    >
      <span class="flex items-center gap-2 min-w-0">
        <svg
          viewBox="0 0 24 24"
          class={['w-3.5 h-3.5 shrink-0', isSelected ? 'text-cr-accent' : 'text-cr-muted']}
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="9" y1="13" x2="15" y2="13" />
          <line x1="9" y1="17" x2="13" y2="17" />
        </svg>
        <span class="font-cr-mono text-xs font-semibold truncate">
          {group.noteName}
        </span>
      </span>

      <span class="flex items-center gap-1.5 shrink-0">
        {#if group.needsReview}
          <span class="cr-badge-rev">{reviewTag}</span>
        {/if}
        {#if refCount > 0}
          <span class="py-px px-1.5 font-cr-mono text-[10px] bg-cr-drawer border border-cr-border text-cr-accent">
            {refLabel}
          </span>
        {/if}
      </span>
    </button>
  {/each}
</div>

<style>
  .cr-note-switcher::-webkit-scrollbar {
    width: 4px;
  }

  .cr-note-switcher::-webkit-scrollbar-track {
    background: var(--cr-bg-drawer);
  }

  .cr-note-switcher::-webkit-scrollbar-thumb {
    background: var(--cr-border);
    border-radius: 2px;
  }
</style>
