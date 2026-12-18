<script lang="ts">
  import type { Application, ApplicationStatus, MatchedJob } from "../../types/api.ts";
  import { applicationStatusLabel, applicationStatusTone, date } from "../../utils/format.ts";
  import JobCard from "../jobs/JobCard.svelte";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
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
    <Empty.Root class="rounded-xl border bg-card">
      {#if hasSkills}
        <Empty.Header>
          <Empty.Title>No matching jobs right now</Empty.Title>
          <Empty.Description>New openings that ask for your skills show up here.</Empty.Description>
        </Empty.Header>
      {:else}
        <Empty.Header>
          <Empty.Title>Add your skills to see matching jobs</Empty.Title>
          <Empty.Description>We compare them with what each opening asks for.</Empty.Description>
        </Empty.Header>
        <Empty.Content><Button size="lg" href="/profile">Add skills</Button></Empty.Content>
      {/if}
    </Empty.Root>
  {/if}
</section>

{#if recent.length}
  <section class="mt-10">
    <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
      <h2 class="text-xl font-medium tracking-tight">Latest applications</h2>
      <a href="/me/applications" class="text-sm font-medium text-brand hover:underline">See all</a>
    </div>
    <Card.Root class="gap-0 py-0">
    <ul class="divide-y">
      {#each recent as app (app.id)}
        <li class="flex flex-wrap items-center gap-3 px-5 py-4">
          <div class="min-w-0 flex-1 basis-48">
            <a href="/me/applications/{app.id}" class="font-medium hover:text-brand">{app.job.title}</a>
            <p class="text-sm text-muted-foreground">{app.job.company} · Applied {date(app.createdAt)}</p>
          </div>
          <Badge variant="secondary" class={badgeTone[applicationStatusTone[app.status]]}>{applicationStatusLabel[app.status]}</Badge>
        </li>
      {/each}
    </ul>
    </Card.Root>
  </section>
{/if}
