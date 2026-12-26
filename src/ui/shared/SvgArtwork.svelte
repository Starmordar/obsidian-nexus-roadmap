<script lang="ts">
  import { svgArtwork } from '../attachments/svg-artwork.ts';

  interface Props {
    innerSvg: string;
    viewBox?: string;
    className?: string;
  }

  let { innerSvg, viewBox = '0 0 100 100', className = 'w-full h-full block' }: Props = $props();
</script>

<svg {@attach svgArtwork(innerSvg)} {viewBox} class={className}></svg>
