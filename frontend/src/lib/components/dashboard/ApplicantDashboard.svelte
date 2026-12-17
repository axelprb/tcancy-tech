<script lang="ts">
  import type { Application, ApplicationStatus, MatchedJob } from "../../types/api.ts";
  import { applicationStatusLabel, applicationStatusTone, date } from "../../utils/format.ts";
  import JobCard from "../jobs/JobCard.svelte";
  import Badge from "../ui/Badge.svelte";
  import Button from "../ui/Button.svelte";
  import { cardClass } from "../ui/styles.ts";
  import StatCard from "./StatCard.svelte";

  type Props = { counts: Record<ApplicationStatus, number>; recent: Application[]; matches: MatchedJob[]; hasSkills: boolean };
  let { counts, recent, matches, hasSkills }: Props = $props();
  const statuses = Object.keys(applicationStatusLabel) as ApplicationStatus[];
</script>

<section aria-label="Your applications" class="grid grid-cols-2 gap-4 lg:grid-cols-4">
  {#each statuses as status (status)}
    <StatCard value={counts[status]} label={applicationStatusLabel[status]} href="/me/applications?status={status}" />
  {/each}
</section>

<section class="mt-10">
  <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
    <h2 class="text-xl font-medium tracking-tight">Jobs that match your skills</h2>
    <a href="/jobs" class="text-sm font-medium text-brand hover:underline">Browse all jobs</a>
  </div>
  {#if matches.length}
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {#each matches as job (job.id)}<JobCard {job} matched={job.matchedSkills} />{/each}
    </div>
  {:else}
    <div class="{cardClass} p-8 text-center">
      {#if hasSkills}
        <p class="font-medium">No matching jobs right now</p>
        <p class="mt-1 text-sm text-muted">New openings that ask for your skills show up here.</p>
      {:else}
        <p class="font-medium">Add your skills to see matching jobs</p>
        <p class="mt-1 mb-5 text-sm text-muted">We compare them with what each opening asks for.</p>
        <Button href="/profile">Add skills</Button>
      {/if}
    </div>
  {/if}
</section>

{#if recent.length}
  <section class="mt-10">
    <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
      <h2 class="text-xl font-medium tracking-tight">Latest applications</h2>
      <a href="/me/applications" class="text-sm font-medium text-brand hover:underline">See all</a>
    </div>
    <ul class="{cardClass} divide-y divide-line">
      {#each recent as app (app.id)}
        <li class="flex flex-wrap items-center gap-3 px-5 py-4">
          <div class="min-w-0 flex-1 basis-48">
            <a href="/me/applications/{app.id}" class="font-medium hover:text-brand">{app.job.title}</a>
            <p class="text-sm text-muted">{app.job.company} · Applied {date(app.createdAt)}</p>
          </div>
          <Badge tone={applicationStatusTone[app.status]}>{applicationStatusLabel[app.status]}</Badge>
        </li>
      {/each}
    </ul>
  </section>
{/if}
