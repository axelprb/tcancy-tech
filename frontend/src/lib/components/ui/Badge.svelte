<script lang="ts">
  import type { Snippet } from "svelte";

  let { tone = "neutral", children }: { tone?: "neutral" | "brand" | "green" | "amber" | "red"; children: Snippet } =
    $props();

  const tones = {
    neutral: "bg-surface text-muted",
    brand: "bg-brand-soft text-brand",
    green: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    red: "bg-red-50 text-red-700",
  };
</script>

<span class="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium {tones[tone]}">{@render children()}</span>
