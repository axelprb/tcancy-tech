<script lang="ts">
  import { auth } from "../../state/auth.svelte.ts";
  import type { AlumniStats, MyJob } from "../../types/api.ts";
  import { date } from "../../utils/format.ts";
  import Badge from "../ui/Badge.svelte";
  import Button from "../ui/Button.svelte";
  import { cardClass } from "../ui/styles.ts";
  import StatCard from "./StatCard.svelte";

  let { stats, jobs }: { stats: AlumniStats; jobs: MyJob[] } = $props();
  const verified = $derived(auth.user?.alumniStatus === "VERIFIED");
</script>

{#if !verified}
  <div class="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
    <p class="text-sm text-amber-900">Your account needs alumni verification before you can post jobs.</p>
    <Button size="sm" href="/verification">Go to verification</Button>
  </div>
{/if}

<section aria-label="Your numbers" class="grid grid-cols-2 gap-4 lg:grid-cols-4">
  <StatCard value={stats.jobs.OPEN} label="Open jobs" href="/my-jobs?status=OPEN" />
  <StatCard value={stats.newApplications} label="Applications in the last 7 days" href="/my-jobs" />
  <StatCard value={stats.applications.SUBMITTED} label="Waiting for your review" href="/my-jobs" />
  <StatCard value={stats.applications.ACCEPTED} label="Accepted applicants" href="/my-jobs" />
</section>

<section class="mt-10">
  <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
    <h2 class="text-xl font-medium tracking-tight">Latest jobs</h2>
    {#if jobs.length}<a href="/my-jobs" class="text-sm font-medium text-brand hover:underline">See all</a>{/if}
  </div>
  {#if jobs.length}
    <ul class="{cardClass} divide-y divide-line">
      {#each jobs as job (job.id)}
        <li class="flex flex-wrap items-center gap-3 px-5 py-4">
          <div class="min-w-0 flex-1 basis-48">
            <a href="/jobs/{job.id}" class="font-medium hover:text-brand">{job.title}</a>
            <p class="text-sm text-muted">{job.company} · Posted {date(job.createdAt)}</p>
          </div>
          {#if job.status === "CLOSED"}<Badge>Closed</Badge>{/if}
          <Button variant="secondary" size="sm" href="/my-jobs/{job.id}/applicants">
            {job.applicationCount} applicant{job.applicationCount === 1 ? "" : "s"}
          </Button>
        </li>
      {/each}
    </ul>
  {:else}
    <div class="{cardClass} p-8 text-center">
      <p class="font-medium">You have not posted a job yet</p>
      <p class="mt-1 text-sm text-muted">Your openings and their applicants show up here.</p>
      {#if verified}<Button href="/my-jobs/new" class="mt-5">Post a job</Button>{/if}
    </div>
  {/if}
</section>
