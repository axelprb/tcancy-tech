<script lang="ts">
  import JobForm from "#lib/components/jobs/JobForm.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head><title>Post a job · TCancy</title></svelte:head>

<div class="mx-auto max-w-3xl">
  <a href="/my-jobs" class="text-sm text-muted-foreground hover:text-ink">← My jobs</a>
  <h1 class="mt-4 mb-6 text-3xl font-medium tracking-tight">Post a job</h1>
  <JobForm skills={data.skills} company={data.company} />
</div>
