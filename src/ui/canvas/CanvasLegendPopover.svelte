<script lang="ts">
  import { getSkillTreeContext } from '../state/ui-context.ts';

  interface Props {
    onClose: () => void;
  }

  let { onClose }: Props = $props();

  const { ui } = getSkillTreeContext();
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const quickJumpKey = isMac ? '⌘K' : 'Ctrl+K';
  const openNoteKey = isMac ? '⌘↵' : 'Ctrl+↵';

  let statusLegend = $derived([
    {
      label: 'In Progress',
      swatchStyle: 'border-color: var(--cr-accent); background: rgba(var(--cr-accent-rgb), 0.22);',
      isDashed: false,
    },
    {
      label: 'Completed (100%)',
      swatchStyle: 'border-color: var(--cr-mint); background: rgba(var(--cr-mint-rgb), 0.22);',
      isDashed: false,
    },
    {
      label: `Optional (${ui.theme.labels.optionalTag})`,
      swatchStyle: 'border-color: var(--cr-violet); background: rgba(var(--cr-violet-rgb), 0.2);',
      isDashed: false,
    },
    {
      label: `Needs Review (${ui.theme.labels.reviewTag})`,
      swatchStyle: 'border-color: var(--cr-yellow); background: rgba(var(--cr-yellow-rgb), 0.22);',
      isDashed: false,
    },
    {
      label: 'Not Started',
      swatchStyle: 'border-color: var(--cr-border-muted); background: var(--cr-bg-surface);',
      isDashed: false,
    },
    {
      label: `Unmapped (${ui.theme.labels.stubText})`,
      swatchStyle: 'border-color: var(--cr-border-muted); background: transparent;',
      isDashed: true,
    },
  ]);

  const shortcutItems = [
    { keys: [quickJumpKey, '/'], desc: 'Quick jump' },
    { keys: ['Tab'], desc: 'Switch search filter' },
    { keys: [openNoteKey], desc: 'Preview matched note' },
    { keys: ['Esc'], desc: 'Clear focus / close' },
    { keys: ['Drag', 'Scroll'], desc: 'Pan & zoom' },
  ];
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
          <svg
            viewBox="0 0 24 24"
            class="w-3.5 h-3.5"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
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
                    'w-3 h-3 rounded-[2px] border shrink-0',
                    item.isDashed && 'border-dashed',
                  ]}
                  style={item.swatchStyle}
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
              <svg
                viewBox="0 0 16 16"
                class="w-3 h-3 text-cr-mint shrink-0"
                fill="rgba(158, 206, 106, 0.22)"
                stroke="currentColor"
                stroke-width="1.6"
                aria-hidden="true"
              >
                <polygon points="8,1.5 14,4.8 14,11.2 8,14.5 2,11.2 2,4.8" />
              </svg>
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
