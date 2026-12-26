<script lang="ts">
  import { getSkillTreeContext } from '../state/ui-context.ts';

  interface Props {
    roadmapLabel: string;
    notesLabel: string;
    firstNotePath?: string | null;
  }

  let { roadmapLabel, notesLabel, firstNotePath = null }: Props = $props();

  const { ui, controller } = getSkillTreeContext();

  let activeTab = $derived(ui.inspectorTab);
</script>

<div
  class="grid grid-cols-2 gap-1.5 bg-cr-deep p-1 border border-cr-border rounded-[2px]"
  role="tablist"
  aria-label="Inspector view"
>
  <button
    class={[
      'py-1.5 px-2 font-cr-display text-xs font-bold tracking-[0.06em] uppercase border cursor-pointer rounded-cr-btn shadow-none h-auto transition-[color,background-color] duration-150',
      activeTab === 'roadmap'
        ? 'bg-cr-surface! text-cr-accent! border-cr-border!'
        : 'bg-transparent border-transparent text-cr-muted hover:text-cr-text',
    ]}
    type="button"
    role="tab"
    aria-selected={activeTab === 'roadmap'}
    onclick={() => controller.setInspectorTab('roadmap')}
  >
    {roadmapLabel}
  </button>
  <button
    class={[
      'py-1.5 px-2 font-cr-display text-xs font-bold tracking-[0.06em] uppercase border cursor-pointer rounded-cr-btn shadow-none h-auto transition-[color,background-color] duration-150',
      activeTab === 'notes'
        ? 'bg-cr-surface! text-cr-accent! border-cr-border!'
        : 'bg-transparent border-transparent text-cr-muted hover:text-cr-text',
    ]}
    type="button"
    role="tab"
    aria-selected={activeTab === 'notes'}
    onclick={() => controller.openNotesTab(firstNotePath)}
  >
    {notesLabel}
  </button>
</div>
