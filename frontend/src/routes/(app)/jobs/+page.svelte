<script lang="ts">
  import JobCard from "#lib/components/jobs/JobCard.svelte";
  import JobFilters from "#lib/components/jobs/JobFilters.svelte";
  import PageNav from "#lib/components/common/PageNav.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head><title>Jobs · TCancy</title></svelte:head>

<div class="mb-8">
  <h1 class="text-3xl font-medium tracking-tight">Find a job</h1>
  <p class="mt-1 text-muted-foreground">Openings posted by verified HMTC ITS alumni.</p>
</div>

<div class="grid gap-6 lg:grid-cols-[17rem_1fr]">
  <aside class="lg:sticky lg:top-24 lg:self-start">
    <JobFilters skills={data.skills} />
  </aside>

  <section aria-label="Results">
    <p class="mb-4 text-sm text-muted-foreground">{data.jobs.total} job{data.jobs.total === 1 ? "" : "s"} found</p>
    {#if data.jobs.items.length}
      <div class="grid gap-4 sm:grid-cols-2">
        {#each data.jobs.items as job (job.id)}
          <JobCard {job} />
        {/each}
      </div>
    {:else}
      <div class="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-muted-foreground">
        No jobs match your filters.
      </div>
    {/if}
    <PageNav page={data.jobs.page} totalPages={data.jobs.totalPages} />
  </section>
</div>
