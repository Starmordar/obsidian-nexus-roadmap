<script lang="ts">
  import {
    findQuestById,
    findSectionById,
    findTopicById,
  } from '../../model/find-roadmap-target.ts';
  import {
    getOverallStats,
    getSectionStats,
    getTopicStats,
  } from '../../model/get-roadmap-stats.ts';
  import { getGraphDisplayName } from '../../model/topic-visibility.ts';

  import { getSkillTreeContext } from '../state/ui-context.ts';

  const { ui } = getSkillTreeContext();

  let centerStats = $derived(
    ui.tooltip.type === 'center' ? getOverallStats(ui.data) : null,
  );
  let graphTitle = $derived(
    getGraphDisplayName(ui.settings.roadmapBasePath).toUpperCase(),
  );
  let topic = $derived(
    ui.tooltip.type === 'topic' ? findTopicById(ui.data, ui.tooltip.id) : null,
  );
  let topicStats = $derived(topic ? getTopicStats(topic) : null);
  let foundSection = $derived(
    ui.tooltip.type === 'section' ? findSectionById(ui.data, ui.tooltip.id) : null,
  );
  let sectionStats = $derived(
    foundSection ? getSectionStats(foundSection.section) : null,
  );
  let quest = $derived(
    ui.tooltip.type === 'quest' ? findQuestById(ui.data, ui.tooltip.id) : null,
  );

  let hasContent = $derived(
    ui.activeOverlay === 'none' &&
      ui.tooltip.visible &&
      ((ui.tooltip.type === 'center' && Boolean(centerStats)) ||
        (ui.tooltip.type === 'topic' && Boolean(topic)) ||
        (ui.tooltip.type === 'section' && Boolean(foundSection)) ||
        (ui.tooltip.type === 'quest' && Boolean(quest))),
  );
</script>

<div
  class={[
    'cr-canvas-tooltip pointer-events-none absolute z-40 px-3.5 py-2.5 bg-cr-tooltip border border-cr-border rounded-cr-card shadow-[0_12px_28px_rgba(0,0,0,0.6)] text-xs text-cr-text max-w-[270px] [clip-path:var(--cr-clip-tooltip)]',
    !hasContent && 'hidden!',
  ]}
  style:--cr-tip-x="{ui.tooltip.x}px"
  style:--cr-tip-y="{ui.tooltip.y}px"
>
  {#if ui.tooltip.type === 'center' && centerStats}
    <div class="font-cr-display font-bold text-sm text-cr-accent">{graphTitle} CORE</div>
    <div class="font-cr-mono text-[11px] text-cr-text mt-[3px]">
      {ui.theme.labels.requiredLabel}: {centerStats.reqDone}/{centerStats.reqTotal} ({Math.round(centerStats.reqPct * 100)}%)
    </div>
    <div class="font-cr-mono text-[11px] text-cr-violet mt-[3px]">
      {ui.theme.labels.optionalLabel}: {centerStats.niceDone}/{centerStats.niceTotal} ({Math.round(centerStats.nicePct * 100)}%)
    </div>
  {:else if ui.tooltip.type === 'topic' && topic && topicStats}
    <div class="font-cr-mono text-[10px] text-cr-muted">{topic.serial}</div>
    <div class="font-cr-display font-bold text-sm text-cr-text">{topic.label}</div>
    <div class="text-cr-secondary mt-1 text-xs">
      {#if !topic.hasRoadmapFile}
        No {ui.settings.roadmapFilename} in {topic.folder ?? topic.label}
      {:else}
        {topicStats.totalDone}/{topicStats.totalItems} done · {topic.sections.length} sections
      {/if}
    </div>
    {#if topicStats.reviewCount > 0}
      <div class="font-cr-mono text-[11px] text-cr-yellow mt-[3px]">
        ● {topicStats.reviewCount} Needs Review
      </div>
    {/if}
  {:else if ui.tooltip.type === 'section' && foundSection && sectionStats}
    <div class="font-cr-mono text-[10px] text-cr-muted">{foundSection.topic.label}</div>
    <div class="font-semibold text-[13.5px] text-cr-text">{foundSection.section.label}</div>
    <div class="text-cr-secondary mt-1 text-xs">
      {#if sectionStats.isEmpty}
        Unmapped stub
      {:else}
        {sectionStats.done}/{sectionStats.total} done ({Math.round(sectionStats.pct * 100)}%)
      {/if}
    </div>
    <div
      class={[
        'font-cr-mono text-[10px] mt-1',
        foundSection.section.priority === 'required' ? 'text-cr-accent' : 'text-cr-violet',
      ]}
    >
      {foundSection.section.priority === 'required'
        ? ui.theme.labels.requiredLabel
        : ui.theme.labels.optionalLabel}
    </div>
    {#if foundSection.section.needsReview}
      <div class="font-cr-mono text-[11px] text-cr-yellow mt-[3px]">● Needs Review</div>
    {/if}
  {:else if ui.tooltip.type === 'quest' && quest}
    <div class="font-cr-mono text-[10px] text-cr-accent">{quest.serial} · SIDE QUEST</div>
    <div class="font-semibold text-[13.5px] text-cr-text">{quest.label}</div>
    <div class="text-cr-secondary mt-1 text-xs">
      {#if quest.lifecycle === 'completed'}
        {#if quest.hasChecklist}
          {#if quest.archived}
            ★ Completed · Archived
          {:else}
            ★ Completed ({quest.done}/{quest.total} done)
          {/if}
        {:else}
          ★ Completed · {quest.linkedNotes.length} note{quest.linkedNotes.length === 1 ? '' : 's'}
        {/if}
      {:else}
        {quest.done}/{quest.total} done
      {/if}
    </div>
  {/if}
</div>

<style>
  .cr-canvas-tooltip {
    left: var(--cr-tip-x);
    top: var(--cr-tip-y);
  }
</style>
