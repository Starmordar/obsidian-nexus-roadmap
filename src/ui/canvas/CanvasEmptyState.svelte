<script lang="ts">
  import { CENTER_ICON_SVG } from '../../config/topic-icons.ts';
  import { normalizeBasePathKey } from '../../model/topic-visibility.ts';

  import SvgArtwork from '../components/SvgArtwork.svelte';
  import { getSkillTreeContext } from '../state/ui-context.ts';

  const MAX_QUICK_LAUNCH = 4;

  interface Props {
    onOpenFolderPicker: () => void;
  }

  let { onOpenFolderPicker }: Props = $props();

  const { ui, actions } = getSkillTreeContext();

  let activePath = $derived(normalizeBasePathKey(ui.settings.roadmapBasePath));
  let hasActiveRoadmap = $derived(activePath.length > 0);
  let roadmapFilename = $derived(ui.settings.roadmapFilename.trim() || '- Roadmap.md');
  let sideQuestsFolder = $derived(ui.settings.sideQuestsFolder.trim() || '- Side Quests');

  let detectedRoadmaps = $derived.by(() => {
    void ui.reloadVersion;
    return actions.onGetFolderOptions();
  });

  let quickLaunchOptions = $derived(detectedRoadmaps.slice(0, MAX_QUICK_LAUNCH));
  let hasMoreRoadmaps = $derived(detectedRoadmaps.length > MAX_QUICK_LAUNCH);
</script>

<div
  class="absolute inset-0 z-10 flex items-center justify-center p-6 pointer-events-none select-none"
>
  <div class="w-full max-w-[420px] flex flex-col items-center text-center pointer-events-auto">
    <div class="cr-empty-emblem-wrap mb-5">
      <div
        class="cr-empty-emblem w-[88px] h-[88px] p-3.5 flex items-center justify-center text-cr-accent"
      >
        <SvgArtwork innerSvg={CENTER_ICON_SVG} />
      </div>
    </div>

    {#if !hasActiveRoadmap && detectedRoadmaps.length > 0}
      <h2 class="m-0 font-cr-display text-lg font-bold tracking-[0.08em] uppercase text-cr-bright">
        NO ROADMAP SELECTED
      </h2>
      <p class="mt-2 mb-5 max-w-[340px] font-cr-body text-[13px] text-cr-secondary leading-relaxed">
        Choose a roadmap folder to launch the skill tree, or switch anytime from the top bar.
      </p>

      <div class="w-full flex flex-col gap-2">
        {#each quickLaunchOptions as option (option.path)}
          <span class="cr-chamfer-wrap cr-launch-wrap w-full">
            <button
              class="cr-chamfer-btn cr-launch-btn w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
              type="button"
              onclick={() => actions.onSwitchRootFolder(option.path)}
            >
              <span class="min-w-0 flex flex-col gap-0.5">
                <span class="font-cr-display text-[13.5px] font-bold tracking-[0.05em] uppercase text-cr-text truncate">
                  {option.name}
                </span>
                <span class="font-cr-mono text-[10.5px] text-cr-muted truncate">
                  {option.path}
                </span>
              </span>

              {#if option.roadmapCount > 0}
                <span class="font-cr-mono text-[10px] font-bold px-1.5 py-0.5 border border-cr-accent/45 bg-cr-accent/12 text-cr-accent shrink-0">
                  {option.roadmapCount} MAP{option.roadmapCount === 1 ? '' : 'S'}
                </span>
              {/if}
            </button>
          </span>
        {/each}
      </div>

      {#if hasMoreRoadmaps}
        <span class="cr-chamfer-wrap cr-cta-wrap mt-3">
          <button
            class="cr-chamfer-btn cr-cta-btn h-9 px-4 font-cr-display text-xs font-bold tracking-[0.07em] uppercase text-cr-accent cursor-pointer"
            type="button"
            onclick={onOpenFolderPicker}
          >
            BROWSE ALL ({detectedRoadmaps.length})
          </button>
        </span>
      {/if}
    {:else if !hasActiveRoadmap}
      <h2 class="m-0 font-cr-display text-lg font-bold tracking-[0.08em] uppercase text-cr-bright">
        NO ROADMAPS YET
      </h2>
      <p class="mt-2 mb-5 max-w-[360px] font-cr-body text-[13px] text-cr-secondary leading-relaxed">
        Create a vault folder with domain subfolders containing
        <code class="cr-code-pill">{roadmapFilename}</code> checklists to generate your first skill
        tree.
      </p>

      <div class="cr-chamfer-card w-full max-w-[300px] px-4 py-3 text-left font-cr-mono text-[11.5px] leading-[1.65] text-cr-secondary">
        <div class="text-cr-accent font-semibold">My Roadmap/</div>
        <div class="pl-2 text-cr-text">├─ Databases/</div>
        <div class="pl-6 text-cr-muted">└─ {roadmapFilename}</div>
        <div class="pl-2 text-cr-text">└─ {sideQuestsFolder}/</div>
      </div>
    {:else}
      <h2 class="m-0 font-cr-display text-lg font-bold tracking-[0.08em] uppercase text-cr-bright">
        NO DOMAINS DETECTED
      </h2>
      <p class="mt-2 mb-5 max-w-[360px] font-cr-body text-[13px] text-cr-secondary leading-relaxed">
        No topic subfolders or <code class="cr-code-pill">{sideQuestsFolder}</code> were found under
        <code class="cr-code-pill">{activePath}</code>.
      </p>

      <span class="cr-chamfer-wrap cr-cta-wrap">
        <button
          class="cr-chamfer-btn cr-cta-btn h-9 px-4 font-cr-display text-xs font-bold tracking-[0.07em] uppercase text-cr-accent cursor-pointer"
          type="button"
          onclick={onOpenFolderPicker}
        >
          SWITCH ROADMAP
        </button>
      </span>
    {/if}
  </div>
</div>

<style>
  .cr-empty-emblem-wrap {
    filter: drop-shadow(0 0 18px rgba(var(--cr-accent-rgb), 0.26));
  }

  .cr-empty-emblem {
    position: relative;
    isolation: isolate;
    background: rgba(var(--cr-accent-rgb), 0.65);
    clip-path: var(--cr-clip-icon-lg);
  }

  .cr-empty-emblem::before {
    content: "";
    position: absolute;
    inset: 1.5px;
    z-index: -1;
    background: var(--cr-bg-trigger);
    clip-path: var(--cr-clip-icon-lg);
  }

  .cr-launch-wrap:hover,
  .cr-cta-wrap:hover {
    filter: drop-shadow(0 0 8px rgba(var(--cr-accent-rgb), 0.24));
  }

  .cr-launch-btn {
    --cr-chamfer-border: rgba(var(--cr-accent-rgb), 0.45);
    --cr-chamfer-bg: var(--cr-bg-trigger);
  }

  .cr-launch-btn:hover {
    --cr-chamfer-border: var(--cr-accent);
    --cr-chamfer-bg: var(--cr-bg-trigger-hover);
  }

  .cr-cta-btn {
    --cr-chamfer-border: rgba(var(--cr-accent-rgb), 0.6);
    --cr-chamfer-bg: color-mix(in srgb, var(--cr-accent) 10%, var(--cr-bg-drawer));
  }

  .cr-cta-btn:hover {
    --cr-chamfer-border: var(--cr-accent);
    --cr-chamfer-bg: color-mix(in srgb, var(--cr-accent) 18%, var(--cr-bg-drawer));
    color: var(--cr-text-bright);
  }
</style>
