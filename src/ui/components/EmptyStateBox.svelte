<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    title?: string;
    titleClass?: string;
    children: Snippet;
  }

  let { title, titleClass, children }: Props = $props();
</script>

<div class="border border-dashed border-cr-border py-6 px-4 text-center bg-cr-empty-box rounded">
  {#if title}
    <div
      class={[
        'font-cr-display text-sm font-bold tracking-[0.08em] uppercase',
        titleClass ?? 'text-cr-muted',
      ]}
    >
      {title}
    </div>
  {/if}
  {@render children()}
</div>
