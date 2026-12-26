<script lang="ts">
  import { getSkillTreeContext } from '../state/ui-context.ts';

  const { controller } = getSkillTreeContext();
</script>

<button
  class="bg-transparent border-0 shadow-none h-auto text-cr-muted cursor-pointer py-1 px-1.5 text-sm hover:text-cr-text"
  type="button"
  title="Close inspector"
  aria-label="Close inspector"
  onclick={() => controller.closeDrawer()}
>
  ✕
</button>
