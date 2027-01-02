<script lang="ts">
  import { MOCK_ROADMAP_PRESETS } from '../fixtures/mock-roadmaps.ts';

  import {
    REAL_FIXTURE_ID,
    formatAuditBreakdown,
  } from './layout-lab-state.svelte.ts';
  import type { LayoutLabStore } from './layout-lab-state.svelte.ts';

  interface Props {
    store: LayoutLabStore;
    onSelectFixture: (fixture: string) => void;
  }

  let { store, onSelectFixture }: Props = $props();

  let telemetry = $derived(store.telemetry);

  let computeTone = $derived.by(() => {
    const ms = telemetry?.computeMs ?? 0;
    if (ms < 16) return 'is-fast';
    if (ms < 50) return 'is-mid';
    return 'is-slow';
  });

  let auditTooltip = $derived(telemetry ? formatAuditBreakdown(telemetry.audit) : '');

  let pillCountLabel = $derived.by(() => {
    if (!telemetry) return '0';
    return telemetry.visiblePillCount === telemetry.totalPillCount
      ? `${telemetry.totalPillCount}`
      : `${telemetry.visiblePillCount}/${telemetry.totalPillCount}`;
  });
</script>

<header class="cr-lab-bar" aria-label="Preview Telemetry Toolbar">
  <div class="cr-lab-brand">
    <span class="cr-lab-dot" aria-hidden="true"></span>
    <span class="cr-lab-title">SILICON FLOORPLAN</span>
  </div>

  <label class="cr-lab-select-wrap">
    <span class="cr-lab-select-label">DATA</span>
    <select
      class="cr-lab-select"
      aria-label="Dataset Preset"
      value={store.fixture}
      onchange={event => onSelectFixture((event.currentTarget as HTMLSelectElement).value)}
    >
      <option value={REAL_FIXTURE_ID}>
        {store.hasRealVault ? 'Real Vault (Live)' : 'Real Vault (No vault)'}
      </option>
      {#each MOCK_ROADMAP_PRESETS as preset (preset.id)}
        <option value={preset.id}>{preset.label}</option>
      {/each}
    </select>
  </label>

  {#if telemetry}
    <div class="cr-lab-telemetry" aria-label="Layout Telemetry">
      <span class="cr-lab-chip cr-lab-regime" title="Active Silicon Floorplan regime">
        {telemetry.regime}
      </span>

      <span class={['cr-lab-chip', computeTone]} title="Pure layout compute time">
        {telemetry.computeMs.toFixed(1)} ms
      </span>

      <span
        class="cr-lab-chip cr-lab-dims"
        title={`1080p fit zoom: ${(telemetry.fitZoom1080p * 100).toFixed(0)}%`}
      >
        {telemetry.width}×{telemetry.height} · {telemetry.aspectRatio.toFixed(2)}:1
      </span>

      <span class="cr-lab-chip cr-lab-counts" title="Domains / Pills / Side Quests">
        {telemetry.domainCount}D / {pillCountLabel}P / {telemetry.questCount}Q
      </span>

      <div
        class={[
          'cr-lab-audit',
          telemetry.audit.totalViolations === 0 ? 'is-clean' : 'is-fail',
        ]}
        title={auditTooltip}
        role="status"
      >
        <span class="cr-lab-audit-label">
          {telemetry.audit.totalViolations === 0
            ? '✓ 0 issues'
            : `✕ ${telemetry.audit.totalViolations} ${telemetry.audit.totalViolations === 1 ? 'issue' : 'issues'}`}
        </span>
        <div class="cr-lab-audit-popover" role="tooltip">
          <div class="cr-lab-pop-title">INVARIANT AUDIT</div>
          <div class="cr-lab-pop-row"><span>Hub overlaps</span><b>{telemetry.audit.hubOverlaps}</b></div>
          <div class="cr-lab-pop-row"><span>Pill–Hub overlaps</span><b>{telemetry.audit.pillHubOverlaps}</b></div>
          <div class="cr-lab-pop-row"><span>Pill–Pill overlaps</span><b>{telemetry.audit.pillOverlaps}</b></div>
          <div class="cr-lab-pop-row"><span>Quest overlaps</span><b>{telemetry.audit.questOverlaps}</b></div>
          <div class="cr-lab-pop-row"><span>Wire–Pill clips</span><b>{telemetry.audit.wirePillClips}</b></div>
          <div class="cr-lab-pop-row"><span>Trunk crossings</span><b>{telemetry.audit.trunkCrossings}</b></div>
          <div class="cr-lab-pop-row"><span>Non-finite coords</span><b>{telemetry.audit.nanCoords}</b></div>
          <div class="cr-lab-pop-sep"></div>
          <div class="cr-lab-pop-row"><span>1080p fit zoom</span><b>{(telemetry.fitZoom1080p * 100).toFixed(0)}%</b></div>
        </div>
      </div>
    </div>
  {/if}
</header>
