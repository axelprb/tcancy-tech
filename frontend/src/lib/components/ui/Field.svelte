<!-- A label, its control and the error under it, so every form looks and behaves the same. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  let { label, error, hint, children }: { label: string; error?: string; hint?: string; children: Snippet } = $props();
</script>

<label class="block text-sm font-medium text-ink">
  {label}
  <span class="mt-1.5 block">{@render children()}</span>
  {#if hint && !error}<span class="mt-1 block text-xs font-normal text-muted">{hint}</span>{/if}
  {#if error}<span class="mt-1 block text-xs font-normal text-red-600">{error}</span>{/if}
</label>
