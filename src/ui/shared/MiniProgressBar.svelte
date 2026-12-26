<script lang="ts">
  interface Props {
    percent: number;
    color: string;
    spacingClass?: string;
  }

  let { percent, color, spacingClass = 'mt-1.5' }: Props = $props();

  let clampedPercent = $derived(Math.max(0, Math.min(100, Math.round(percent))));
</script>

<div
  class={[
    'w-full h-1.5 p-px bg-cr-deep border border-cr-accent/16 rounded-none overflow-hidden',
    spacingClass,
  ]}
>
  <div
    class="cr-progress-fill h-full transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
    style:--cr-bar-width="{clampedPercent}%"
    style:--cr-bar-color={color}
  ></div>
</div>

<style>
  .cr-progress-fill {
    width: var(--cr-bar-width);
    background-color: var(--cr-bar-color);
  }
</style>
