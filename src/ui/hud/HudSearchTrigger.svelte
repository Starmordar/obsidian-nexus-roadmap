<script lang="ts">
  interface Props {
    isOpen: boolean;
    onOpen: () => void;
  }

  let { isOpen, onOpen }: Props = $props();

  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const shortcutModifier = isMac ? '⌘' : 'Ctrl';
  const shortcutTitle = isMac ? '⌘ K' : 'Ctrl + K';
</script>

<div class={['cr-hud-search cr-chamfer-wrap cr-search-wrap', isOpen && 'is-open']}>
  <button
    class={[
      'cr-chamfer-btn cr-search-btn w-full h-9 inline-flex items-center justify-between gap-2.5 text-left cursor-pointer group',
      isOpen && 'is-open',
    ]}
    type="button"
    title="Quick jump ({shortcutTitle} or /)"
    aria-label="Quick jump ({shortcutTitle})"
    aria-haspopup="dialog"
    aria-expanded={isOpen}
    onclick={onOpen}
  >
    <span class="cr-search-lead flex items-center gap-2.5 min-w-0">
      <svg
        viewBox="0 0 24 24"
        class={[
          'w-4 h-4 shrink-0 transition-colors duration-150',
          isOpen ? 'text-cr-accent' : 'text-cr-accent/80 group-hover:text-cr-accent',
        ]}
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="M21 21l-4.35-4.35" />
      </svg>
      <span
        class={[
          'cr-search-label-full font-cr-body text-[13px] font-normal tracking-normal truncate transition-colors duration-150',
          isOpen ? 'text-cr-text' : 'text-cr-secondary group-hover:text-cr-text',
        ]}
      >
        Search roadmap, quests, notes...
      </span>
      <span
        class={[
          'cr-search-label-short font-cr-body text-[13px] font-normal tracking-normal truncate transition-colors duration-150',
          isOpen ? 'text-cr-text' : 'text-cr-secondary group-hover:text-cr-text',
        ]}
      >
        Search...
      </span>
    </span>

    <span
      class={[
        'cr-search-kbd inline-flex items-center gap-1 px-1.5 py-0.5 bg-cr-deep border rounded-[2px] font-cr-mono text-[11px] font-semibold leading-none shrink-0 transition-colors duration-150',
        isOpen
          ? 'border-cr-accent/60 text-cr-text'
          : 'border-cr-border text-cr-secondary group-hover:border-cr-border-muted group-hover:text-cr-text',
      ]}
      aria-hidden="true"
    >
      <span class={isMac ? 'font-sans text-[12px] leading-none' : 'text-[10.5px] leading-none'}>
        {shortcutModifier}
      </span>
      <span class="leading-none">K</span>
    </span>
  </button>
</div>

<style>
  .cr-hud-search {
    flex: 1 1 180px;
    max-width: 340px;
    min-width: 120px;
  }

  .cr-search-btn {
    padding: 0 14px;
    --cr-chamfer-border: rgba(var(--cr-accent-rgb), 0.45);
    --cr-chamfer-bg: var(--cr-bg-trigger);
  }

  .cr-search-label-short {
    display: none;
  }

  .cr-search-wrap:hover {
    filter: drop-shadow(0 0 8px rgba(var(--cr-accent-rgb), 0.18));
  }

  .cr-search-wrap.is-open {
    filter: drop-shadow(0 0 10px rgba(var(--cr-accent-rgb), 0.32));
  }

  .cr-search-btn:hover {
    --cr-chamfer-border: var(--cr-accent);
    --cr-chamfer-bg: var(--cr-bg-trigger-hover);
  }

  .cr-search-btn.is-open {
    --cr-stroke: 1.5px;
    --cr-chamfer-border: var(--cr-accent);
    --cr-chamfer-bg: var(--cr-bg-trigger-hover);
  }

  @container hud (min-width: 1080px) {
    .cr-hud-search {
      justify-self: center;
      width: 100%;
      max-width: none;
      min-width: 0;
    }
  }

  @container hud (max-width: 739px) {
    .cr-search-btn {
      padding: 0 11px;
    }

    .cr-search-label-full {
      display: none;
    }

    .cr-search-label-short {
      display: inline;
    }
  }

  @container hud (max-width: 639px) {
    .cr-hud-search {
      flex: 0 0 auto;
      min-width: 0;
      width: auto;
    }

    .cr-search-btn {
      width: auto;
      padding: 0 10px;
      gap: 8px;
    }

    .cr-search-label-short {
      display: none;
    }
  }

  @container hud (max-width: 459px) {
    .cr-search-btn {
      width: 36px;
      padding: 0;
      justify-content: center;
      gap: 0;
    }

    .cr-search-kbd {
      display: none;
    }
  }
</style>
