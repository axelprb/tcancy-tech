<!-- One number that links to the list behind it. -->
<script lang="ts">
  import * as Card from "#lib/components/ui/card/index.js";

  let { value, label, href }: { value: number; label: string; href: string } = $props();
</script>

<a {href} class="group block rounded-xl">
  <Card.Root size="sm" class="h-full gap-1 transition group-hover:ring-brand/40">
    <Card.Content>
      <span class="block text-3xl font-medium tracking-tight">{value}</span>
      <span class="block text-sm text-muted-foreground">{label}</span>
    </Card.Content>
  </Card.Root>
</a>
