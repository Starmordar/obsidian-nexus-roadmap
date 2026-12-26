<script lang="ts">
  import { tokenizeMarkdownInline } from '../../format/format-markdown-html.ts';

  interface Props {
    text: string;
  }

  let { text }: Props = $props();
  let tokens = $derived(tokenizeMarkdownInline(text));
</script>

{#each tokens as token, idx (`${idx}:${token.kind}`)}
  {#if token.kind === 'code'}
    <code class="cr-code-pill">{token.text}</code>
  {:else if token.kind === 'strong'}
    <strong class="cr-strong">{token.text}</strong>
  {:else if token.kind === 'em'}
    <em class="cr-em">{token.text}</em>
  {:else}
    {token.text}
  {/if}
{/each}
