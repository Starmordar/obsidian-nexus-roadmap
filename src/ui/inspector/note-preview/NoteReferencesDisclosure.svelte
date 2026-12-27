<script lang="ts">
  import type { LinkedNoteReference } from '../../../model/roadmap-types.ts';
  import { slugify } from '../../../parser/parse-wikilink.ts';

  import InlineMarkdown from '../../shared/InlineMarkdown.svelte';
  import UiIcon from '../../shared/UiIcon.svelte';

  interface Props {
    references: LinkedNoteReference[];
    label?: string;
    highlightedHeading: string | null;
    isOpen: boolean;
    onToggle: () => void;
    onSelectReference: (ref: LinkedNoteReference, index: number) => void;
  }

  let {
    references,
    label = 'REFERENCES',
    highlightedHeading,
    isOpen,
    onToggle,
    onSelectReference,
  }: Props = $props();

  let activeSlug = $derived(highlightedHeading ? slugify(highlightedHeading) : '');
  let referenceRows = $derived(
    references.map((ref, idx) => {
      const refText = ref.heading || ref.alias || ref.itemTitle;
      const isHighlighted = Boolean(
        activeSlug && ref.heading && slugify(ref.heading) === activeSlug,
      );
      return { key: `${ref.linkTarget}:${idx}`, ref, idx, refText, isHighlighted };
    }),
  );
</script>

<div class="bg-cr-drawer/75 border border-cr-border/80 rounded-[2px]">
  <button
    class="w-full flex items-center justify-between gap-2 py-1.5 px-2.5 bg-transparent border-0 rounded-none shadow-none hover:shadow-none text-left cursor-pointer h-auto transition-colors duration-150 hover:bg-cr-surface-hover/60"
    type="button"
    aria-expanded={isOpen}
    onclick={onToggle}
  >
    <span
      class="flex items-center gap-1.5 min-w-0 font-cr-mono text-[10.5px] tracking-[0.08em] uppercase text-cr-secondary"
    >
      <span class="text-cr-accent font-semibold shrink-0">{label} ({references.length})</span>
      {#if highlightedHeading && !isOpen}
        <span class="text-cr-muted normal-case tracking-normal truncate">
          · #{highlightedHeading}
        </span>
      {/if}
    </span>
    <UiIcon
      name="chevron-down"
      className={[
        'w-3.5 h-3.5 shrink-0 transition-[transform,color] duration-150',
        isOpen ? 'rotate-180 text-cr-accent' : 'text-cr-muted',
      ].join(' ')}
      strokeWidth={2.2}
    />
  </button>

  {#if isOpen}
    <div class="border-t border-cr-border/70 p-1.5 flex flex-col gap-0.5">
      {#each referenceRows as { key, ref, idx, refText, isHighlighted } (key)}
        <button
          class={[
            'w-full flex items-center justify-start gap-2 py-1 px-2 text-left bg-transparent border border-transparent rounded-none shadow-none hover:shadow-none cursor-pointer h-auto text-[11.5px] transition-[background-color,border-color,color] duration-120',
            isHighlighted
              ? 'bg-cr-accent/12 hover:bg-cr-accent/18 border-cr-accent/45 text-cr-bright'
              : ref.done
                ? 'text-cr-text hover:bg-cr-surface-hover hover:text-cr-bright'
                : 'text-cr-secondary hover:bg-cr-surface-hover hover:text-cr-text',
          ]}
          type="button"
          title={ref.heading ? `Jump to "${ref.heading}"` : `Jump to ${refText}`}
          onclick={() => onSelectReference(ref, idx)}
        >
          <span
            class={[
              'shrink-0 text-[11px] leading-none',
              ref.marker ? 'text-cr-yellow' : ref.done ? 'text-cr-mint' : 'text-cr-muted',
            ]}
            aria-hidden="true"
          >
            {ref.marker === 'diamond' ? '◆' : ref.marker === 'arrow' ? '→' : ref.done ? '✓' : '○'}
          </span>
          <span class="truncate"><InlineMarkdown text={refText} /></span>
        </button>
      {/each}
    </div>
  {/if}
</div>
