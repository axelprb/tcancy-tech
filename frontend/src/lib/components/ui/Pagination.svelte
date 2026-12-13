<!-- Prev / next links that keep the current query string and change only ?page=. -->
<script lang="ts">
  import { page as current } from "$app/state";
  import Button from "./Button.svelte";

  let { page, totalPages }: { page: number; totalPages: number } = $props();

  function url(n: number) {
    const query = new URLSearchParams(current.url.search);
    query.set("page", String(n));
    return `?${query}`;
  }
</script>

{#if totalPages > 1}
  <nav class="mt-8 flex items-center justify-center gap-3 text-sm" aria-label="Pagination">
    {#if page > 1}<Button variant="secondary" size="sm" href={url(page - 1)}>← Prev</Button>{/if}
    <span class="text-muted">Page {page} of {totalPages}</span>
    {#if page < totalPages}<Button variant="secondary" size="sm" href={url(page + 1)}>Next →</Button>{/if}
  </nav>
{/if}
