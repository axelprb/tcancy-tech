<!-- The newest open jobs (up to six), live from the API, as the app's JobCard on the surface band.
     Without any job the space of a card row stays reserved. -->
<script lang="ts">
  import type { Job } from "../../types/api.ts";
  import JobCard from "../jobs/JobCard.svelte";
  import Arrow from "./Arrow.svelte";

  let { jobs, total }: { jobs: Job[]; total: number } = $props();
</script>

<section class="section ground-surface" id="jobs" aria-labelledby="jobs-h">
  <div class="wrap">
    <div class="section-head">
      <h2 id="jobs-h">Latest openings. <span class="muted">Each one posted by a verified HMTC alumnus.</span></h2>
    </div>
    {#if jobs.length}
      <div class="jobs" class:four={jobs.length === 4}>
        {#each jobs as job (job.id)}
          <JobCard {job} reload />
        {/each}
      </div>
      <p class="more"><a class="link" href="/jobs" data-sveltekit-reload>Browse all {total} open jobs</a></p>
    {:else}
      <div class="empty">
        <p>No openings yet. Verified alumni can post the first one from their account.</p>
        <a class="btn btn--primary" href="#signup">Post a job<Arrow /></a>
      </div>
    {/if}
  </div>
</section>

<style>
  .more { margin-top: var(--s-6); }
  /* Three across on a desktop, two on a tablet, one on a phone; one or two jobs stretch to fill the row. */
  .jobs { display: grid; gap: var(--card-gap); grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); }
  @media (min-width: 1024px) { .four { grid-template-columns: 1fr 1fr; } } /* 2x2 instead of 3 + 1 */
  .empty {
    display: grid;
    place-content: center;
    justify-items: center;
    gap: var(--s-5);
    min-height: 260px;
    padding: var(--s-5);
    border: 1px dashed color-mix(in srgb, var(--ink) 22%, transparent);
    border-radius: var(--r-lg);
    text-align: center;
  }
  .empty p { max-width: 40ch; font-size: var(--t-lead); color: var(--muted); }
</style>
