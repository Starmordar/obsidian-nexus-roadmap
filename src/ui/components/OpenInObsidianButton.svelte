<script lang="ts">
  interface Props {
    label: string;
    targetLabel: string;
    extraClass?: string;
    onclick: (event: MouseEvent) => void;
  }

  let { label, targetLabel, extraClass = '', onclick }: Props = $props();

  let accessibleTitle = $derived(`Open ${targetLabel} in Obsidian`);
</script>

<button
  class={['cr-open-obsidian-btn shrink-0', extraClass]}
  type="button"
  title={accessibleTitle}
  aria-label={accessibleTitle}
  {onclick}
>
  {label} ↗
</button>
