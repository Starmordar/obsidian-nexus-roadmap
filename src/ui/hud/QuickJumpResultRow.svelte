<script lang="ts">
  import { splitHighlightedText } from '../../format/highlight-search-text.ts';
  import type {
    RoadmapSearchEntry,
    SearchMatchHint,
  } from '../../model/search-roadmap-nodes.ts';

  import { getSkillTreeContext } from '../state/ui-context.ts';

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

  let progressColor = $derived.by(() => {
    if (entry.kind === 'quest') {
      const { quest } = ui.theme.palette;
      if (entry.needsReview) return quest.reviewAccent;
      if (entry.isCompletedQuest) return quest.completedAccent;
      return quest.activeAccent;
    }

    return ui.theme.palette.getStatusTheme({
      done: entry.done,
      total: entry.total,
      needsReview: entry.needsReview,
      isNice: entry.priority === 'nice_to_have',
      isTopicHub: entry.kind === 'topic',
    }).art;
  });

  let labelSegments = $derived(splitHighlightedText(entry.label, query));
  let hasLabelHighlight = $derived(labelSegments.some(seg => seg.isMatch));
  let parentSegments = $derived(
    entry.parentLabel ? splitHighlightedText(entry.parentLabel, query) : [],
  );
  let hintSegments = $derived(
    matchHint ? splitHighlightedText(matchHint.text, query) : [],
  );

  function handleClick(event: MouseEvent) {
    const openNote = matchHint?.kind === 'note' && (event.metaKey || event.ctrlKey);
    onSelect(openNote);
  }
</script>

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
        {#each labelSegments as seg, i (i)}
          {#if seg.isMatch}<mark class="cr-search-mark">{seg.text}</mark>{:else}{seg.text}{/if}
        {/each}
      </span>

      {#if entry.parentLabel}
        <span class="font-cr-mono text-[10.5px] text-cr-muted truncate shrink-0 max-w-[210px]">
          · {#if hasLabelHighlight}{entry.parentLabel}{:else}{#each parentSegments as seg, i (i)}{#if seg.isMatch}<span class="text-cr-secondary">{seg.text}</span>{:else}{seg.text}{/if}{/each}{/if}
        </span>
      {/if}
    </div>

    <div class="flex items-center gap-2 shrink-0">
      {#if entry.needsReview}
        <span class="cr-badge-rev">{ui.theme.labels.reviewTag}</span>
      {/if}
      {#if entry.priority === 'nice_to_have'}
        <span class="py-px px-1.5 font-cr-mono text-[9.5px] font-semibold tracking-[0.04em] border border-cr-violet/55 bg-cr-violet/10 text-cr-violet rounded-[2px]">
          {ui.theme.labels.optionalTag}
        </span>
      {/if}
      <span
        class="min-w-[46px] text-right font-cr-mono text-[11px] tabular-nums"
        style="color: {progressColor};"
      >
        {entry.progressText}
      </span>
    </div>
  </div>

  {#if matchHint}
    <div class="flex items-center gap-1.5 pl-[72px] font-cr-mono text-[10.5px] text-cr-secondary truncate w-full">
      {#if matchHint.kind === 'note'}
        <svg
          viewBox="0 0 24 24"
          class="w-3 h-3 text-cr-accent shrink-0"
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
      {:else}
        <span class="text-cr-accent shrink-0" aria-hidden="true">•</span>
      {/if}
      <span class="truncate">
        {#each hintSegments as seg, i (i)}
          {#if seg.isMatch}<mark class="cr-search-mark">{seg.text}</mark>{:else}{seg.text}{/if}
        {/each}
      </span>
    </div>
  {/if}
</button>

<style>
  .cr-search-mark {
    background: rgba(var(--cr-accent-rgb), 0.22);
    color: var(--cr-text-bright);
    border-radius: 2px;
    padding: 0 1px;
  }
</style>
