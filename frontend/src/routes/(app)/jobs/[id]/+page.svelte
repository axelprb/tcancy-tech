<script lang="ts">
  import { page } from "$app/state";
  import ApplyForm from "#lib/components/jobs/ApplyForm.svelte";
  import Badge from "#lib/components/ui/Badge.svelte";
  import Button from "#lib/components/ui/Button.svelte";
  import { cardClass } from "#lib/components/ui/styles.ts";
  import { auth } from "#lib/state/auth.svelte.ts";
  import { initials, jobTypeLabel, workModeLabel } from "#lib/utils/format.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const job = $derived(data.job);
  const today = new Date().toISOString().slice(0, 10);
  const acceptsApplications = $derived(job.status === "OPEN" && (!job.deadline || job.deadline >= today));

  let applied = $state(false);
</script>

<svelte:head><title>{job.title} at {job.company} · TCancy</title></svelte:head>

<a href="/jobs" class="text-sm text-muted hover:text-ink">← All jobs</a>

<div class="mt-4 grid gap-6 lg:grid-cols-[1fr_22rem]">
  <article class="{cardClass} p-6 sm:p-8">
    <div class="flex items-start gap-4">
      <span class="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-lg font-medium text-brand">
        {initials(job.company)}
      </span>
      <div>
        <h1 class="text-2xl font-medium tracking-tight">{job.title}</h1>
        <p class="text-muted">{job.company}{job.location ? ` · ${job.location}` : ""}</p>
      </div>
    </div>

    <div class="mt-5 flex flex-wrap gap-2">
      <Badge tone="brand">{jobTypeLabel[job.type]}</Badge>
      <Badge tone="green">{workModeLabel[job.workMode]}</Badge>
      {#if job.status === "CLOSED"}<Badge tone="red">Closed</Badge>{/if}
      {#each job.skills as skill (skill.id)}<Badge>{skill.name}</Badge>{/each}
    </div>

    <!-- Plain text with line breaks kept; never {@html}, so posted text can't inject scripts. -->
    <p class="mt-8 whitespace-pre-line leading-relaxed">{job.description}</p>

    <p class="mt-8 border-t border-line pt-4 text-sm text-muted">
      Posted by {job.owner.name} on {new Date(job.createdAt).toLocaleDateString("en-GB")}
      {#if job.deadline}· Apply before {job.deadline}{/if}
    </p>
  </article>

  <aside class="{cardClass} h-fit p-6 lg:sticky lg:top-24">
    {#if !acceptsApplications}
      <p class="text-sm text-muted">This job is no longer accepting applications.</p>
    {:else if !auth.user}
      <h2 class="font-medium">Interested?</h2>
      <p class="mt-1 mb-4 text-sm text-muted">Log in as a job seeker to apply with your CV.</p>
      <Button block href="/login?redirect={encodeURIComponent(page.url.pathname)}">Log in to apply</Button>
    {:else if auth.user.id === job.owner.id}
      <h2 class="mb-4 font-medium">Your job post</h2>
      <Button block href="/my-jobs/{job.id}/applicants">View applicants</Button>
    {:else if auth.user.role !== "APPLICANT"}
      <p class="text-sm text-muted">Only job seeker accounts can apply.</p>
    {:else if applied}
      <h2 class="font-medium text-emerald-700">Application sent</h2>
      <p class="mt-1 text-sm text-muted">
        The owner gets an email now. Track it in <a href="/me/applications" class="text-brand underline">My applications</a>.
      </p>
    {:else}
      <h2 class="mb-4 font-medium">Apply for this job</h2>
      <ApplyForm jobId={job.id} onApplied={() => (applied = true)} />
    {/if}
  </aside>
</div>
