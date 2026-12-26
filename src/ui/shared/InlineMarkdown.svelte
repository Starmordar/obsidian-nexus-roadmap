<script lang="ts">
  import { tokenizeMarkdownInline } from '../../format/format-markdown-html.ts';

  interface Props {
    text: string;
  }

  let { text }: Props = $props();

  let keyedTokens = $derived.by(() => {
    let offset = 0;
    return tokenizeMarkdownInline(text).map(token => {
      const key = `${offset}:${token.kind}:${token.text}`;
      offset += token.text.length + 1;
      return { key, token };
    });
  });
</script>

{#each keyedTokens as { key, token } (key)}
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
