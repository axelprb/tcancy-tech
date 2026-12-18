<!-- One number, linking to the list behind it when there is one. -->
<script lang="ts">
  import * as Card from "#lib/components/ui/card/index.js";

  let { value, label, href }: { value: number; label: string; href?: string } = $props();
</script>

<svelte:element this={href ? "a" : "div"} {href} class="group block rounded-xl">
  <Card.Root size="sm" class="h-full gap-1 transition {href ? 'group-hover:ring-brand/40' : ''}">
    <Card.Content>
      <span class="block text-3xl font-medium tracking-tight">{value}</span>
      <span class="block text-sm text-muted-foreground">{label}</span>
    </Card.Content>
  </Card.Root>
</svelte:element>
