<script lang="ts">
  import type { OverallStats } from '../../model/roadmap-types.ts';

  interface Props {
    stats: OverallStats;
  }

  let { stats }: Props = $props();

  let reqPct = $derived(Math.round(stats.reqPct * 100));
  let nicePct = $derived(Math.round(stats.nicePct * 100));
</script>

<div class="flex flex-wrap items-center justify-center gap-5 flex-1 max-w-[560px]">
  <div class="min-w-[155px] flex-1 max-w-[235px]">
    <div class="flex items-center justify-between font-cr-display text-xs font-bold tracking-[0.06em] uppercase mb-1">
      <span class="text-cr-mint">REQUIRED</span>
      <span class="font-cr-mono text-[11px] tabular-nums text-cr-text">{stats.reqDone}/{stats.reqTotal} · {reqPct}%</span>
    </div>
    <div
      class="relative w-full h-2.5 p-0.5 bg-cr-deep border border-cr-mint/45 shadow-[inset_0_0_8px_rgba(var(--cr-mint-rgb),0.08)] rounded-none overflow-hidden [clip-path:polygon(0_0,calc(100%-5px)_0,100%_5px,100%_100%,5px_100%,0_calc(100%-5px))]"
    >
      <div
        class="h-full transition-[width] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] [background:linear-gradient(90deg,rgba(var(--cr-mint-rgb),0.55)_0%,var(--cr-mint)_100%)] shadow-[0_0_10px_rgba(var(--cr-mint-rgb),0.42)]"
        style="width: {reqPct}%"
      ></div>
    </div>
  </div>

  <div class="min-w-[155px] flex-1 max-w-[235px]">
    <div class="flex items-center justify-between font-cr-display text-xs font-bold tracking-[0.06em] uppercase mb-1">
      <span class="text-cr-violet">NICE TO HAVE</span>
      <span class="font-cr-mono text-[11px] tabular-nums text-cr-text">{stats.niceDone}/{stats.niceTotal} · {nicePct}%</span>
    </div>
    <div
      class="relative w-full h-2.5 p-0.5 bg-cr-deep border border-cr-violet/45 shadow-[inset_0_0_8px_rgba(var(--cr-violet-rgb),0.08)] rounded-none overflow-hidden [clip-path:polygon(0_0,calc(100%-5px)_0,100%_5px,100%_100%,5px_100%,0_calc(100%-5px))]"
    >
      <div
        class="h-full transition-[width] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] [background:linear-gradient(90deg,rgba(var(--cr-violet-rgb),0.55)_0%,var(--cr-violet)_100%)] shadow-[0_0_10px_rgba(var(--cr-violet-rgb),0.42)]"
        style="width: {nicePct}%"
      ></div>
    </div>
  </div>
</div>
