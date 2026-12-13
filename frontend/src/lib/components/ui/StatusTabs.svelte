<!-- Filter links that set ?status= (empty value = all) and reset ?page=, so lists stay bookmarkable. -->
<script lang="ts">
  import { page } from "$app/state";

  let { options }: { options: { value: string; label: string }[] } = $props();

  const current = $derived(page.url.searchParams.get("status") ?? "");

  function href(value: string) {
    const query = new URLSearchParams(page.url.search);
    query.delete("page");
    if (value) query.set("status", value);
    else query.delete("status");
    return `?${query}`;
  }
</script>

<nav class="inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-white p-1 text-sm" aria-label="Filter by status">
  {#each options as o (o.value)}
    <a
      href={href(o.value)}
      aria-current={current === o.value ? "page" : undefined}
      class="rounded-lg px-3 py-1.5 font-medium transition {current === o.value
        ? 'bg-brand text-white'
        : 'text-muted hover:bg-surface hover:text-ink'}">{o.label}</a
    >
  {/each}
</nav>
