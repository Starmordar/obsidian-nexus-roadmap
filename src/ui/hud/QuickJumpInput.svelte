<script lang="ts">
  interface Props {
    value: string;
    inputEl?: HTMLInputElement;
    listboxId: string;
    activeDescendantId?: string;
    onKeydown: (event: KeyboardEvent) => void;
    onClear: () => void;
  }

  let {
    value = $bindable(),
    inputEl = $bindable(),
    listboxId,
    activeDescendantId,
    onKeydown,
    onClear,
  }: Props = $props();
</script>

<div class="relative flex items-center bg-cr-deep border border-cr-accent/55 focus-within:border-cr-accent rounded-cr-btn px-3 h-9 transition-colors duration-150">
  <svg
    viewBox="0 0 24 24"
    class="w-4 h-4 text-cr-accent shrink-0 mr-2.5"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.35-4.35" />
  </svg>

  <input
    bind:this={inputEl}
    bind:value
    class="cr-jump-input flex-1 min-w-0 text-[13px] font-cr-mono text-cr-text placeholder:font-cr-body placeholder:text-[13px] placeholder:font-normal placeholder:tracking-normal placeholder:text-cr-muted"
    type="text"
    role="combobox"
    aria-expanded="true"
    aria-autocomplete="list"
    aria-controls={listboxId}
    aria-activedescendant={activeDescendantId}
    placeholder="Search domains, sections, quests, or notes..."
    autocomplete="off"
    spellcheck="false"
    onkeydown={onKeydown}
  />

  {#if value.length > 0}
    <button
      class="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 inline-flex items-center justify-center bg-transparent border-0 shadow-none p-0 text-cr-muted hover:text-cr-bright cursor-pointer transition-colors duration-120"
      type="button"
      title="Clear search"
      aria-label="Clear search"
      onclick={onClear}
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
  {/if}
</div>

<style>
  /* Override Obsidian's default input[type="text"] chrome inside our custom frame */
  .cr-jump-input,
  .cr-jump-input:hover,
  .cr-jump-input:focus,
  .cr-jump-input:focus-visible {
    background: transparent !important;
    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;
    outline: none !important;
    padding: 0 24px 0 0 !important;
    margin: 0 !important;
    height: 100% !important;
    appearance: none !important;
  }
</style>
