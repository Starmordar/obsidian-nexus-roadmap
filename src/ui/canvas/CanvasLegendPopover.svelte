<script lang="ts">
  import UiIcon from '../shared/UiIcon.svelte';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();

  const { ui, shortcuts } = getSkillTreeContext();

  let statusLegend = $derived([
    { label: 'In Progress', border: 'var(--cr-accent)', bg: 'rgba(var(--cr-accent-rgb), 0.22)', isDashed: false },
    { label: 'Completed (100%)', border: 'var(--cr-mint)', bg: 'rgba(var(--cr-mint-rgb), 0.22)', isDashed: false },
    { label: `Optional (${ui.theme.labels.optionalTag})`, border: 'var(--cr-violet)', bg: 'rgba(var(--cr-violet-rgb), 0.2)', isDashed: false },
    { label: `Needs Review (${ui.theme.labels.reviewTag})`, border: 'var(--cr-yellow)', bg: 'rgba(var(--cr-yellow-rgb), 0.22)', isDashed: false },
    { label: 'Not Started', border: 'var(--cr-border-muted)', bg: 'var(--cr-bg-surface)', isDashed: false },
    { label: `Unmapped (${ui.theme.labels.stubText})`, border: 'var(--cr-border-muted)', bg: 'transparent', isDashed: true },
  ]);

  let shortcutItems = $derived([
    { keys: [shortcuts.quickJumpKey, '/'], desc: 'Quick jump' },
    { keys: ['Tab'], desc: 'Switch search filter' },
    { keys: [shortcuts.previewNoteKey], desc: 'Preview matched note' },
    { keys: ['Esc'], desc: 'Clear focus / close' },
    { keys: ['Drag', 'Scroll'], desc: 'Pan & zoom' },
  ]);
</script>

<div
  id="cr-canvas-legend"
  class="cr-chamfer-menu-wrap absolute bottom-full left-0 mb-2 w-[min(430px,calc(100vw-32px))] z-30"
  role="dialog"
  aria-label="Roadmap legend and keyboard shortcuts"
>
  <div class="cr-chamfer-menu w-full">
    <div class="cr-chamfer-menu-inner p-3.5 flex flex-col gap-3">
      <div class="flex items-center justify-between gap-2 pb-2 border-b border-cr-border">
        <span class="font-cr-display text-xs font-bold tracking-[0.08em] uppercase text-cr-accent">
          Legend &amp; Shortcuts
        </span>
        <button
          class="w-5 h-5 inline-flex items-center justify-center bg-transparent border-0 shadow-none p-0 text-cr-muted hover:text-cr-bright cursor-pointer"
          type="button"
          title="Close legend (Esc)"
          aria-label="Close legend"
          onclick={onClose}
        >
          <UiIcon name="close" className="w-3.5 h-3.5" strokeWidth={2.2} />
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div class="flex flex-col gap-2">
          <div class="font-cr-mono text-[9.5px] font-bold tracking-[0.14em] uppercase text-cr-muted">
            Status &amp; Orbit
          </div>
          <ul class="m-0 p-0 list-none flex flex-col gap-1.5">
            {#each statusLegend as item (item.label)}
              <li class="flex items-center gap-2 font-cr-mono text-[11px] text-cr-secondary">
                <span
                  class={[
                    'cr-legend-swatch w-3 h-3 rounded-[2px] border shrink-0',
                    item.isDashed && 'border-dashed',
                  ]}
                  style:--cr-swatch-border={item.border}
                  style:--cr-swatch-bg={item.bg}
                  aria-hidden="true"
                ></span>
                <span>{item.label}</span>
              </li>
            {/each}
            <li class="flex items-center gap-2 font-cr-mono text-[11px] text-cr-secondary pt-1 border-t border-cr-border/60">
              <span
                class="w-2.5 h-2.5 rotate-45 border border-cr-accent bg-cr-accent/20 shrink-0 ml-[1px]"
                aria-hidden="true"
              ></span>
              <span>Active Side Quest</span>
            </li>
            <li class="flex items-center gap-2 font-cr-mono text-[11px] text-cr-secondary">
              <UiIcon name="hexagon" className="w-3 h-3 text-cr-mint shrink-0" />
              <span>Completed Quest</span>
            </li>
          </ul>
        </div>

        <div class="flex flex-col gap-2">
          <div class="font-cr-mono text-[9.5px] font-bold tracking-[0.14em] uppercase text-cr-muted">
            Shortcuts
          </div>
          <ul class="m-0 p-0 list-none flex flex-col gap-1.5">
            {#each shortcutItems as item (item.desc)}
              <li class="flex items-center justify-between gap-2 font-cr-mono text-[11px] text-cr-secondary">
                <span>{item.desc}</span>
                <span class="inline-flex items-center gap-1 shrink-0">
                  {#each item.keys as keyLabel (keyLabel)}
                    <kbd class="px-1.5 py-0.5 bg-cr-surface border border-cr-border-muted rounded-[2px] text-[10px] font-semibold text-cr-text leading-none">
                      {keyLabel}
                    </kbd>
                  {/each}
                </span>
              </li>
            {/each}
          </ul>
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .cr-legend-swatch {
    border-color: var(--cr-swatch-border);
    background: var(--cr-swatch-bg);
  }
</style>
