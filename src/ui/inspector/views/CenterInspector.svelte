<script lang="ts">
  import { CENTER_ICON_SVG } from '../../../config/topic-icons.ts';
  import { getOverallStats } from '../../../model/get-roadmap-stats.ts';
  import { getGraphDisplayName, normalizeBasePathKey } from '../../../model/topic-visibility.ts';

  import MiniProgressBar from '../../shared/MiniProgressBar.svelte';
  import SvgArtwork from '../../shared/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../../state/ui-context.ts';
  import DrawerCloseButton from '../DrawerCloseButton.svelte';

  import CenterDomainLists from './CenterDomainLists.svelte';

  const { ui } = getSkillTreeContext();

  let stats = $derived(getOverallStats(ui.data));
  let activePath = $derived(normalizeBasePathKey(ui.settings.roadmapBasePath));
  let graphTitle = $derived(getGraphDisplayName(activePath).toUpperCase());
</script>

{#snippet statCard(
  title: string,
  pct: number,
  done: number,
  total: number,
  toneClass: string,
  barColor: string,
  borderColor: string,
  bgColor: string,
)}
  <div
    class="cr-chamfer-card p-3"
    style:--cr-card-border={borderColor}
    style:--cr-card-bg={bgColor}
  >
    <div class={['font-cr-mono text-[10px] tracking-[0.12em] font-bold', toneClass]}>
      {title}
    </div>
    <div class="font-cr-display text-[26px] font-bold text-cr-text leading-[1.15] my-0.5">
      {Math.round(pct * 100)}%
    </div>
    <div class="font-cr-mono text-[11px] text-cr-muted">{done}/{total} DONE</div>
    <MiniProgressBar percent={pct * 100} color={barColor} spacingClass="mt-2" />
  </div>
{/snippet}

<div class="cr-drawer-header">
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-3 min-w-0">
      <div class="w-14 h-14 shrink-0 border border-cr-accent/50 bg-cr-surface p-1.5 text-cr-accent">
        <SvgArtwork innerSvg={CENTER_ICON_SVG} />
      </div>
      <div class="min-w-0">
        <h2 class="m-0 font-cr-display text-lg font-bold tracking-[0.04em] text-cr-text leading-[1.25] truncate">
          {graphTitle}
        </h2>
        <div class="font-cr-mono text-[10.5px] text-cr-muted mt-0.5 truncate">
          {activePath || 'Vault Root (/)'}
        </div>
      </div>
    </div>
    <DrawerCloseButton />
  </div>
</div>

<div class="cr-drawer-body">
  <div class="grid grid-cols-2 gap-2.5">
    {@render statCard(
      ui.theme.labels.requiredLabel.toUpperCase(),
      stats.reqPct,
      stats.reqDone,
      stats.reqTotal,
      'text-cr-mint',
      'var(--cr-mint)',
      'rgba(var(--cr-mint-rgb), 0.45)',
      'color-mix(in srgb, var(--cr-mint) 6%, var(--cr-bg-surface))',
    )}
    {@render statCard(
      ui.theme.labels.optionalLabel.toUpperCase(),
      stats.nicePct,
      stats.niceDone,
      stats.niceTotal,
      'text-cr-violet',
      'var(--cr-violet)',
      'rgba(var(--cr-violet-rgb), 0.45)',
      'color-mix(in srgb, var(--cr-violet) 6%, var(--cr-bg-surface))',
    )}
  </div>

  <CenterDomainLists />
</div>
