<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { page } from "$app/state";
  import ApplyForm from "#lib/components/jobs/ApplyForm.svelte";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import { auth } from "#lib/state/auth.svelte.ts";
  import { applicationStatusLabel, applicationStatusTone, date, initials, jobTypeLabel, workModeLabel } from "#lib/utils/format.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const job = $derived(data.job);
  const today = new Date().toISOString().slice(0, 10);
  const acceptsApplications = $derived(job.status === "OPEN" && (!job.deadline || job.deadline >= today));
</script>

<svelte:head><title>{job.title} at {job.company} · TCancy</title></svelte:head>

<a href="/jobs" class="text-sm text-muted-foreground hover:text-ink">← All jobs</a>

<div class="mt-4 grid gap-6 lg:grid-cols-[1fr_22rem]">
  <Card.Root>
    <Card.Content class="block">
    <div class="flex items-start gap-4">
      <span class="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-lg font-medium text-brand">
        {initials(job.company)}
      </span>
      <div>
        <h1 class="text-2xl font-medium tracking-tight">{job.title}</h1>
        <p class="text-muted-foreground">{job.company}{job.location ? ` · ${job.location}` : ""}</p>
      </div>
    </div>

    <div class="mt-5 flex flex-wrap gap-2">
      <Badge variant="secondary" class={badgeTone.brand}>{jobTypeLabel[job.type]}</Badge>
      <Badge variant="secondary" class={badgeTone.green}>{workModeLabel[job.workMode]}</Badge>
      {#if job.status === "CLOSED"}<Badge variant="secondary" class={badgeTone.red}>Closed</Badge>{/if}
      {#each job.skills as skill (skill.id)}<Badge variant="secondary" class={badgeTone.neutral}>{skill.name}</Badge>{/each}
    </div>

    <!-- Plain text with line breaks kept; never {@html}, so posted text can't inject scripts. -->
    <p class="mt-8 whitespace-pre-line leading-relaxed">{job.description}</p>
    {#if job.requirements}
      <h2 class="mt-8 text-lg font-medium">Requirements</h2>
      <p class="mt-2 whitespace-pre-line leading-relaxed">{job.requirements}</p>
    {/if}

    <p class="mt-8 border-t border-line pt-4 text-sm text-muted-foreground">
      Posted by {job.owner.name} on {new Date(job.createdAt).toLocaleDateString("en-GB")}
      {#if job.deadline}· Apply before {job.deadline}{/if}
    </p>
  </Card.Content>
  </Card.Root>

  <Card.Root class="h-fit lg:sticky lg:top-24">
    <Card.Content class="block">
    {#if data.application}
      <Badge variant="secondary" class={badgeTone[applicationStatusTone[data.application.status]]}>{applicationStatusLabel[data.application.status]}</Badge>
      <h2 class="mt-3 font-medium">You applied on {date(data.application.createdAt)}</h2>
      <p class="mt-1 text-sm text-muted-foreground">
        You get an email when the status changes. <a href="/me/applications/{data.application.id}" class="text-brand underline">See the status history</a>.
      </p>
    {:else if !acceptsApplications}
      <p class="text-sm text-muted-foreground">This job is no longer accepting applications.</p>
    {:else if !auth.user}
      <h2 class="font-medium">Interested?</h2>
      <p class="mt-1 mb-4 text-sm text-muted-foreground">Log in as a job seeker to apply with your CV.</p>
      <Button class="w-full" size="lg" href="/login?redirect={encodeURIComponent(page.url.pathname)}">Log in to apply</Button>
    {:else if auth.user.id === job.owner.id}
      <h2 class="mb-4 font-medium">Your job post</h2>
      <Button class="w-full" size="lg" href="/my-jobs/{job.id}/applicants">View applicants</Button>
    {:else if auth.user.role !== "APPLICANT"}
      <p class="text-sm text-muted-foreground">Only job seeker accounts can apply.</p>
    {:else}
      <h2 class="mb-4 font-medium">Apply for this job</h2>
      <ApplyForm jobId={job.id} documents={data.documents} onApplied={() => invalidate("app:job")} />
    {/if}
  </Card.Content>
  </Card.Root>
</div>
