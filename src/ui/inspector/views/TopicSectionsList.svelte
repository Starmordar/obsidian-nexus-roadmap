<script lang="ts">
  import { getSectionStats } from '../../../model/get-roadmap-stats.ts';
  import type { RoadmapTopic } from '../../../model/roadmap-types.ts';

  import MiniProgressBar from '../../shared/MiniProgressBar.svelte';
  import UiIcon from '../../shared/UiIcon.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  interface Props {
    topic: RoadmapTopic;
  }

  let { topic }: Props = $props();

  const { ui, controller, host } = getSkillTreeContext();

  let unlinkedReviews = $derived(topic.unlinkedReviewNotes ?? []);
  let sectionRows = $derived(
    topic.sections.map(section => {
      const secStats = getSectionStats(section);
      const isReq = section.priority === 'required';
      const secTheme = ui.theme.palette.getStatusTheme({
        done: secStats.done,
        total: secStats.total,
        needsReview: section.needsReview,
        isNice: !isReq,
      });
      return { section, secStats, isReq, secTheme };
    }),
  );

  function handleOpenUnlinkedNote(event: MouseEvent, notePath: string) {
    host.onOpenLink(notePath, topic.sourcePath || notePath, event.metaKey || event.ctrlKey);
  }
</script>

{#if unlinkedReviews.length > 0}
  <div class="flex flex-col gap-2">
    <div class="font-cr-mono text-[11px] text-cr-yellow tracking-[0.12em] uppercase">
      UNLINKED (RR) NOTES ({unlinkedReviews.length})
    </div>
    {#each unlinkedReviews as note (note.path)}
      <button
        class="cr-chamfer-card cr-card-btn flex! items-center justify-between gap-2"
        type="button"
        title="Open {note.name} in Obsidian"
        onclick={event => handleOpenUnlinkedNote(event, note.path)}
      >
        <span class="flex items-center gap-2 min-w-0 font-cr-mono text-xs font-semibold text-cr-yellow">
          <UiIcon name="note" className="w-3.5 h-3.5 shrink-0" />
          <span class="truncate">{note.name}</span>
        </span>
        <span class="flex items-center gap-1.5 shrink-0">
          <span class="cr-badge-rev">{ui.theme.labels.reviewTag}</span>
          <span class="font-cr-mono text-[11px] text-cr-accent" aria-hidden="true">↗</span>
        </span>
      </button>
    {/each}
  </div>
{/if}

<div class="flex flex-col gap-2">
  <div class="font-cr-mono text-[11px] text-cr-muted tracking-[0.12em] uppercase">
    SECTIONS ({sectionRows.length})
  </div>
  {#each sectionRows as { section, secStats, isReq, secTheme } (section.id)}
    <button
      class="cr-chamfer-card cr-card-btn"
      type="button"
      onclick={() => controller.jumpToSection(section.id)}
    >
      <div class="flex items-center justify-between gap-2">
        <span class="font-semibold text-[13.5px] text-cr-text">{section.label}</span>
        <div class="flex items-center gap-1.5 shrink-0">
          {#if section.needsReview}
            <span class="cr-badge-rev">{ui.theme.labels.reviewTag}</span>
          {/if}
          <span
            class={[
              'py-px px-1.5 font-cr-mono text-[10px] font-semibold tracking-[0.04em] border rounded-[2px]',
              isReq
                ? 'border-cr-border bg-cr-accent/8 text-cr-accent'
                : 'border-cr-violet/50 bg-cr-violet/10 text-cr-violet',
            ]}
          >
            {isReq ? ui.theme.labels.requiredTag : ui.theme.labels.optionalTag}
          </span>
        </div>
      </div>
      <div class="flex items-center justify-between font-cr-mono text-[11px] text-cr-muted mt-1">
        <span>{secStats.isEmpty ? 'UNMAPPED STUB' : `${secStats.done}/${secStats.total} DONE`}</span>
        <span class="cr-sec-pct" style:--cr-tone={secTheme.art}>
          {secStats.isEmpty ? '--' : `${Math.round(secStats.pct * 100)}%`}
        </span>
      </div>
      <MiniProgressBar percent={secStats.pct * 100} color={secTheme.bar} spacingClass="mt-1" />
    </button>
  {/each}
</div>

<style>
  .cr-sec-pct {
    color: var(--cr-tone);
  }
</style>
