<!-- shadcn's Pagination for paged lists: changing the page writes ?page= to the URL, keeping the other filters. -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { page as current } from "$app/state";
  import * as Pagination from "#lib/components/ui/pagination/index.js";

  let { page, totalPages, perPage = 10 }: { page: number; totalPages: number; perPage?: number } = $props();

  function go(n: number) {
    const query = new URLSearchParams(current.url.search);
    query.set("page", String(n));
    goto(`?${query}`);
  }
</script>

{#if totalPages > 1}
  <Pagination.Root class="mt-8" count={totalPages * perPage} {perPage} {page} onPageChange={go}>
    {#snippet children({ pages, currentPage })}
      <Pagination.Content>
        <Pagination.Item><Pagination.Previous /></Pagination.Item>
        {#each pages as p (p.key)}
          <Pagination.Item>
            {#if p.type === "ellipsis"}<Pagination.Ellipsis />
            {:else}<Pagination.Link page={p} isActive={currentPage === p.value} />{/if}
          </Pagination.Item>
        {/each}
        <Pagination.Item><Pagination.Next /></Pagination.Item>
      </Pagination.Content>
    {/snippet}
  </Pagination.Root>
{/if}
