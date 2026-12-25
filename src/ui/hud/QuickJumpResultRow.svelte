<script lang="ts">
  import type {
    RoadmapSearchEntry,
    SearchMatchHint,
  } from '../../model/search-roadmap-nodes.ts';

  import { getSkillTreeContext } from '../state/ui-context.ts';

  interface Props {
    entry: RoadmapSearchEntry;
    matchHint: SearchMatchHint | null;
    isActive: boolean;
    onHover: () => void;
    onSelect: () => void;
  }

  let { entry, matchHint, isActive, onHover, onSelect }: Props = $props();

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
</script>

<button
  data-active-result={isActive ? 'true' : 'false'}
  class={[
    'w-full text-left py-2 px-2.5 rounded-cr-btn shadow-none text-cr-text cursor-pointer h-auto flex flex-col gap-1 transition-[background-color,border-color] duration-100 border',
    isActive
      ? 'bg-cr-accent/14 border-cr-accent/55 border-l-[3px] border-l-cr-yellow'
      : 'bg-transparent border-transparent border-l-[3px] hover:bg-cr-surface hover:border-cr-border',
  ]}
  type="button"
  role="option"
  aria-selected={isActive}
  onmouseenter={onHover}
  onclick={onSelect}
>
  <div class="flex items-center justify-between gap-2 w-full min-w-0">
    <div class="flex items-center gap-2 min-w-0 flex-1">
      <span
        class={[
          'px-1.5 py-px font-cr-mono text-[9.5px] font-bold tracking-[0.06em] border shrink-0',
          kindBadgeClass,
        ]}
      >
        {kindLabel}
      </span>

      <span class="font-cr-display text-[13px] font-bold tracking-[0.03em] text-cr-text truncate">
        {entry.label}
      </span>

      {#if entry.parentLabel}
        <span class="font-cr-mono text-[10.5px] text-cr-muted truncate shrink-0 max-w-[220px]">
          · {entry.parentLabel}
        </span>
      {/if}
    </div>

    <div class="flex items-center gap-1.5 shrink-0">
      {#if entry.needsReview}
        <span class="cr-badge-rev">{ui.theme.labels.reviewTag}</span>
      {/if}
      {#if entry.priority === 'nice_to_have'}
        <span class="py-px px-1 font-cr-mono text-[9.5px] border border-cr-violet/55 text-cr-violet">
          #{ui.theme.labels.optionalTag}
        </span>
      {/if}
      <span class="font-cr-mono text-[11px] tabular-nums" style="color: {progressColor};">
        {entry.progressText}
      </span>
    </div>
  </div>

  {#if matchHint}
    <div class="flex items-center gap-1.5 pl-1 font-cr-mono text-[10.5px] text-cr-secondary truncate w-full">
      <span class="text-cr-accent shrink-0">
        {matchHint.kind === 'note' ? '📄' : '•'}
      </span>
      <span class="truncate">{matchHint.text}</span>
    </div>
  {/if}
</button>
