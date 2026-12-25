<script lang="ts">
  interface Props {
    innerSvg: string;
    viewBox?: string;
    className?: string;
  }

  let { innerSvg, viewBox = '0 0 100 100', className = 'w-full h-full block' }: Props = $props();
</script>

<svg {viewBox} class={className}>{@html innerSvg}</svg>
