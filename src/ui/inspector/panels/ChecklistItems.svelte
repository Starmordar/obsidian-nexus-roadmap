<script lang="ts">
  import { formatMarkdownInline } from '../../../format/format-markdown-html.ts';
  import type { ParsedBullet, ParsedWikilink } from '../../../model/roadmap-types.ts';

  import EmptyStateBox from '../../components/EmptyStateBox.svelte';
  import WikilinkChip from '../../components/WikilinkChip.svelte';

  interface Props {
    items: ParsedBullet[];
    scopeId: string;
    sourcePath: string;
    expandedDenseItems: Record<string, boolean>;
    onToggleDenseItem: (key: string) => void;
    onPreviewNote: (notePath: string, heading: string) => void;
    onOpenLink: (linkTarget: string, sourcePath: string, newLeaf: boolean) => void;
  }

  let {
    items,
    scopeId,
    sourcePath,
    expandedDenseItems,
    onToggleDenseItem,
    onPreviewNote,
    onOpenLink,
  }: Props = $props();

  let itemRows = $derived(
    items.map((item, idx) => {
      const key = `${scopeId}:${idx}`;
      return {
        key,
        item,
        isExpanded: Boolean(expandedDenseItems[key]),
        linkRows: item.links.map((link, linkIdx) => ({
          key: `${link.linkTarget}:${linkIdx}`,
          link,
          chipLabel: `${link.noteName}${link.heading ? `#${link.heading}` : ''}`,
        })),
      };
    }),
  );

  function handleChipClick(event: MouseEvent, link: ParsedWikilink) {
    if (event.metaKey || event.ctrlKey) {
      onOpenLink(link.linkTarget, sourcePath, true);
      return;
    }

    onPreviewNote(link.notePath, link.heading);
  }

  function handleExternalClick(event: MouseEvent, link: ParsedWikilink) {
    if (!link.linkTarget) return;
    onOpenLink(link.linkTarget, sourcePath, event.metaKey || event.ctrlKey);
  }
</script>

{#if items.length === 0}
  <EmptyStateBox title="UNMAPPED STUB">
    <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">
      No checklist bullets detected in this section yet.
    </p>
  </EmptyStateBox>
{:else}
  <div class="flex flex-col gap-2.5">
    {#each itemRows as { key, item, isExpanded, linkRows } (key)}
      <div class="cr-chamfer-card p-3">
        <div class="flex items-start gap-2.5">
          <span
            class={[
              'pointer-events-none mt-0.5 w-4 h-4 rounded-full inline-flex items-center justify-center shrink-0',
              item.done
                ? 'bg-cr-mint/14 text-cr-mint'
                : 'text-cr-border-muted',
            ]}
            aria-hidden="true"
          >
            {#if item.done}
              <svg
                class="w-3 h-3"
                fill="none"
                stroke="currentColor"
                stroke-width="2.8"
                viewBox="0 0 24 24"
              >
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            {:else}
              <svg
                class="w-3 h-3"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                viewBox="0 0 24 24"
              >
                <circle cx="12" cy="12" r="7" />
              </svg>
            {/if}
          </span>
          <span class="sr-only">{item.done ? 'Completed:' : 'Not started:'}</span>

          <div class="flex-1 min-w-0">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center flex-wrap gap-1.5">
                {#if item.partTag}
                  <span
                    class="py-px px-1.5 font-cr-mono text-[10px] bg-cr-accent-alt/12 border border-cr-accent-alt/40 text-cr-accent rounded-[2px]"
                  >
                    {item.partTag}
                  </span>
                {/if}
                <span
                  class={[
                    'text-[13.5px] font-medium leading-[1.4]',
                    item.done ? 'text-cr-text' : 'text-cr-secondary',
                  ]}
                >
                  {@html formatMarkdownInline(item.title)}
                </span>
              </div>

              {#if item.isDense}
                <button
                  class="shrink-0 font-cr-mono text-[10px] text-cr-accent py-0.5 px-1.5 bg-cr-drawer border border-cr-border rounded-[2px] cursor-pointer shadow-none h-auto hover:text-cr-bright hover:border-cr-accent"
                  type="button"
                  onclick={() => onToggleDenseItem(key)}
                >
                  {isExpanded ? 'HIDE' : 'DETAILS'}
                </button>
              {/if}
            </div>

            {#if item.isDense && isExpanded}
              <p class="text-xs text-cr-secondary leading-[1.55] mt-2 mb-0 pt-2 border-t border-cr-border">
                {@html formatMarkdownInline(item.details)}
              </p>
            {/if}

            {#if linkRows.length > 0}
              <div class="flex flex-wrap gap-1.5 mt-2">
                {#each linkRows as { key: linkKey, link, chipLabel } (linkKey)}
                  <WikilinkChip
                    label={chipLabel}
                    openTitle="Open {chipLabel} in Obsidian"
                    onPreview={event => handleChipClick(event, link)}
                    onOpenExternal={event => handleExternalClick(event, link)}
                  />
                {/each}
              </div>
            {/if}
          </div>
        </div>
      </div>
    {/each}
  </div>
{/if}
