<script lang="ts">
  import { CAMERA_CONFIG } from '../../../config/layout-config.ts';
  import { getTopicArtSvg } from '../../../config/topic-icons.ts';
  import { getSectionStats, getTopicStats } from '../../../model/get-roadmap-stats.ts';
  import type { RoadmapSection, RoadmapTopic } from '../../../model/roadmap-types.ts';

  import DrawerCloseButton from '../../components/DrawerCloseButton.svelte';
  import EmptyStateBox from '../../components/EmptyStateBox.svelte';
  import MiniProgressBar from '../../components/MiniProgressBar.svelte';
  import OpenInObsidianButton from '../../components/OpenInObsidianButton.svelte';
  import SvgArtwork from '../../components/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';

  interface Props {
    topic: RoadmapTopic;
  }

  let { topic }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let stats = $derived(getTopicStats(topic));
  let statusTheme = $derived(
    ui.theme.palette.getStatusTheme({
      done: stats.totalDone,
      total: stats.totalItems,
      needsReview: stats.reviewCount > 0,
      isTopicHub: true,
    }),
  );
  let unlinkedReviews = $derived(topic.unlinkedReviewNotes ?? []);
  let artSvg = $derived(
    getTopicArtSvg(topic.folder ?? topic.label, ui.theme.shapes.buildFallbackBadgeSvg),
  );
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

  function handleOpenTopicRoadmap(event: MouseEvent) {
    if (!topic.sourcePath) return;
    actions.onOpenLink(topic.sourcePath, topic.sourcePath, event.metaKey || event.ctrlKey);
  }

  function handleOpenUnlinkedNote(event: MouseEvent, notePath: string) {
    actions.onOpenLink(notePath, topic.sourcePath || notePath, event.metaKey || event.ctrlKey);
  }

  function handleJumpToSection(section: RoadmapSection) {
    actions.onExpandTopic(topic.id);
    actions.onSelectTarget({ type: 'section', id: section.id }, { resetTab: true });
    actions.onFocusNode(section.x, section.y, CAMERA_CONFIG.sectionFocusScale);
  }
</script>

<div class="cr-drawer-header">
  <div class="flex items-center justify-between">
    <button
      class="cr-back-btn"
      type="button"
      onclick={() => actions.onSelectTarget({ type: 'center', id: 'center-2026' })}
    >
      ← CORE
    </button>
    <div class="flex items-center gap-2">
      {#if topic.hasRoadmapFile && topic.sourcePath}
        <OpenInObsidianButton
          label="OPEN ROADMAP"
          targetLabel="roadmap"
          onclick={handleOpenTopicRoadmap}
        />
      {/if}
      <DrawerCloseButton onclick={actions.onCloseDrawer} />
    </div>
  </div>

  <div class="flex items-center gap-4">
    <div
      class="w-[92px] h-[92px] shrink-0 border border-cr-border bg-cr-surface p-2 [clip-path:var(--cr-clip-icon-lg)]"
      style="border-color: {statusTheme.border}; color: {statusTheme.art};"
    >
      <SvgArtwork innerSvg={artSvg} />
    </div>
    <div class="flex-1 min-w-0">
      <div class="font-cr-mono text-[10px] tracking-[0.12em] text-cr-muted">{topic.serial}</div>
      <h2 class="mt-0.5 mb-0 font-cr-display text-[21px] font-bold tracking-[0.05em] uppercase text-cr-text leading-[1.15]">
        {topic.label}
      </h2>
      <div class="font-cr-mono text-xs mt-1" style="color: {statusTheme.art};">
        {#if stats.totalItems === 0}
          UNMAPPED STUB
        {:else}
          {stats.totalDone}/{stats.totalItems} DONE · {Math.round(stats.totalPct * 100)}%
        {/if}
      </div>
      <MiniProgressBar
        percent={stats.totalPct * 100}
        color={statusTheme.bar}
        spacingClass="mt-2"
      />
    </div>
  </div>
</div>

<div class="cr-drawer-body">
  {#if !topic.hasRoadmapFile || topic.sections.length === 0}
    <EmptyStateBox title="UNMAPPED STUB">
      <p class="text-xs text-cr-muted mt-1.5 mb-0 leading-[1.5]">
        {#if topic.folder}
          No <code>{ui.settings.roadmapFilename}</code> found in
          <code>{topic.sourcePath || topic.folder}</code> yet.
        {:else}
          No roadmap file detected in this folder yet.
        {/if}
      </p>
    </EmptyStateBox>
  {:else}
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
              <svg
                viewBox="0 0 24 24"
                class="w-3.5 h-3.5 shrink-0"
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
          onclick={() => handleJumpToSection(section)}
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
            <span style="color: {secTheme.art};">
              {secStats.isEmpty ? '--' : `${Math.round(secStats.pct * 100)}%`}
            </span>
          </div>
          <MiniProgressBar
            percent={secStats.pct * 100}
            color={secTheme.bar}
            spacingClass="mt-1"
          />
        </button>
      {/each}
    </div>
  {/if}
</div>
