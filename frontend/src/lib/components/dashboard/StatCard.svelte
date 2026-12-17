<!-- One number that links to the list behind it. -->
<script lang="ts">
  import { cardClass } from "../ui/styles.ts";

  let { value, label, href }: { value: number; label: string; href: string } = $props();
</script>

<a {href} class="{cardClass} block p-5 transition hover:border-brand/40">
  <span class="block text-3xl font-medium tracking-tight">{value}</span>
  <span class="mt-1 block text-sm text-muted">{label}</span>
</a>
