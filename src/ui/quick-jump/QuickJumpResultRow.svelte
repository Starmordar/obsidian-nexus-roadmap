<script lang="ts">
  import type {
    RoadmapSearchEntry,
    SearchMatchHint,
  } from '../../model/search-roadmap-nodes.ts';

  import UiIcon from '../shared/UiIcon.svelte';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  import {
    buildHighlightedSegments,
    getSearchEntryProgressColor,
  } from './quick-jump-view-model.ts';
  import type { KeyedHighlightSegment } from './quick-jump-view-model.ts';

  interface Props {
    optionId: string;
    entry: RoadmapSearchEntry;
    matchHint: SearchMatchHint | null;
    query: string;
    isActive: boolean;
    onHover: () => void;
    onSelect: (openMatchedNote: boolean) => void;
  }

  let { optionId, entry, matchHint, query, isActive, onHover, onSelect }: Props = $props();

  const { ui } = getSkillTreeContext();

  let kindLabel = $derived(
    entry.kind === 'topic' ? 'DOMAIN' : entry.kind === 'section' ? 'SECTION' : 'QUEST',
  );
  let kindBadgeClass = $derived(
    entry.kind === 'topic'
      ? 'border-cr-accent/50 bg-cr-accent/10 text-cr-accent'
      : entry.kind === 'quest'
        ? 'border-cr-mint/50 bg-cr-mint/10 text-cr-mint'
        : 'border-cr-border bg-cr-deep text-cr-secondary',
  );
  let progressColor = $derived(getSearchEntryProgressColor(entry, ui.theme));
  let labelSegments = $derived(buildHighlightedSegments(entry.label, query));
  let hasLabelHighlight = $derived(labelSegments.some(seg => seg.isMatch));
  let parentSegments = $derived(
    entry.parentLabel ? buildHighlightedSegments(entry.parentLabel, query) : [],
  );
  let hintSegments = $derived(matchHint ? buildHighlightedSegments(matchHint.text, query) : []);

  function handleClick(event: MouseEvent) {
    const openNote = matchHint?.kind === 'note' && (event.metaKey || event.ctrlKey);
    onSelect(openNote);
  }
</script>

{#snippet highlighted(segments: KeyedHighlightSegment[], mode: 'mark' | 'subtle')}
  {#each segments as seg (seg.key)}
    {#if seg.isMatch}
      {#if mode === 'mark'}
        <mark class="cr-search-mark">{seg.text}</mark>
      {:else}
        <span class="text-cr-secondary">{seg.text}</span>
      {/if}
    {:else}
      {seg.text}
    {/if}
  {/each}
{/snippet}

<button
  id={optionId}
  data-active-result={isActive ? 'true' : 'false'}
  class={[
    'w-full text-left py-2 px-2.5 rounded-cr-btn shadow-none text-cr-text cursor-pointer h-auto flex flex-col gap-1 transition-[background-color,border-color] duration-100 border',
    isActive
      ? 'bg-cr-accent/14 border-cr-accent/60'
      : 'bg-transparent border-transparent hover:bg-cr-surface hover:border-cr-border',
  ]}
  type="button"
  role="option"
  aria-selected={isActive}
  onmouseenter={onHover}
  onclick={handleClick}
>
  <div class="flex items-center justify-between gap-2 w-full min-w-0">
    <div class="flex items-center gap-2.5 min-w-0 flex-1">
      <span
        class={[
          'w-[62px] text-center py-px font-cr-mono text-[9.5px] font-bold tracking-[0.06em] border shrink-0',
          kindBadgeClass,
        ]}
      >
        {kindLabel}
      </span>
      <span class="font-cr-display text-[13px] font-bold tracking-[0.03em] text-cr-text truncate">
        {@render highlighted(labelSegments, 'mark')}
      </span>
      {#if entry.parentLabel}
        <span class="font-cr-mono text-[10.5px] text-cr-muted truncate shrink-0 max-w-[210px]">
          · {#if hasLabelHighlight}{entry.parentLabel}{:else}{@render highlighted(parentSegments, 'subtle')}{/if}
        </span>
      {/if}
    </div>

    <div class="flex items-center gap-2 shrink-0">
      {#if entry.needsReview}
        <span class="cr-badge-rev">{ui.theme.labels.reviewTag}</span>
      {/if}
      {#if entry.priority === 'nice_to_have'}
        <span
          class="py-px px-1.5 font-cr-mono text-[9.5px] font-semibold tracking-[0.04em] border border-cr-violet/55 bg-cr-violet/10 text-cr-violet rounded-[2px]"
        >
          {ui.theme.labels.optionalTag}
        </span>
      {/if}
      <span
        class="cr-progress-text min-w-[46px] text-right font-cr-mono text-[11px] tabular-nums"
        style:--cr-progress-color={progressColor}
      >
        {entry.progressText}
      </span>
    </div>
  </div>

  {#if matchHint}
    <div
      class="flex items-center gap-1.5 pl-[72px] font-cr-mono text-[10.5px] text-cr-secondary truncate w-full"
    >
      {#if matchHint.kind === 'note'}
        <UiIcon name="note" className="w-3 h-3 text-cr-accent shrink-0" />
      {:else}
        <span class="text-cr-accent shrink-0" aria-hidden="true">•</span>
      {/if}
      <span class="truncate">{@render highlighted(hintSegments, 'mark')}</span>
    </div>
  {/if}
</button>

<style>
  .cr-progress-text { color: var(--cr-progress-color); }
  .cr-search-mark {
    background: rgba(var(--cr-accent-rgb), 0.22);
    color: var(--cr-text-bright);
    border-radius: 2px;
    padding: 0 1px;
  }
</style>
