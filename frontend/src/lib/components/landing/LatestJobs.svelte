<!-- The four newest open jobs, live from the API, as the app's JobCard (2x2) on the surface band. -->
<script lang="ts">
  import type { Job } from "../../types/api.ts";
  import JobCard from "../jobs/JobCard.svelte";

  let { jobs, total }: { jobs: Job[]; total: number } = $props();
</script>

<section class="section ground-surface" id="jobs" style="--hm: 2" aria-labelledby="jobs-h">
  <div class="wrap">
    <div class="section-head">
      <h2 id="jobs-h">Latest openings. <span class="muted">Each one posted by a verified HMTC alumnus.</span></h2>
    </div>
    {#if jobs.length}
      <div class="grid jobs">
        {#each jobs as job (job.id)}
          <JobCard {job} reload class="span-6" />
        {/each}
      </div>
      <p class="more"><a class="link" href="/jobs" data-sveltekit-reload>Browse all {total} open jobs</a></p>
    {:else}
      <p class="empty">No openings yet. Verified alumni can post the first one from their account.</p>
    {/if}
  </div>
</section>

<style>
  .more { margin-top: var(--s-6); }
  .empty { font-size: var(--t-lead); color: var(--muted); max-width: 40ch; }
</style>
