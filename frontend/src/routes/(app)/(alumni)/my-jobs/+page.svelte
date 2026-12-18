<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { api } from "#lib/api/client.ts";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import PageNav from "#lib/components/common/PageNav.svelte";
  import StatusTabs from "#lib/components/common/StatusTabs.svelte";
  import { confirmAction } from "#lib/state/confirm.svelte.ts";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import { auth } from "#lib/state/auth.svelte.ts";
  import type { MyJob } from "#lib/types/api.ts";
  import { date, jobTypeLabel, workModeLabel } from "#lib/utils/format.ts";
  import type { PageProps } from "./$types";
  import { move, reveal } from "#lib/utils/motion.ts";

  let { data }: PageProps = $props();
  const verified = $derived(auth.user?.alumniStatus === "VERIFIED");
  let error = $state("");

  async function run(action: () => Promise<unknown>) {
    error = "";
    try {
      await action();
      await invalidate("app:my-jobs");
    } catch (e) {
      error = e instanceof Error ? e.message : "Something went wrong.";
    }
  }

  // PUT replaces the whole job, so send every field back with only the status changed.
  const toggle = (job: MyJob) =>
    run(() =>
      api(`/jobs/${job.id}`, {
        method: "PUT",
        body: {
          title: job.title,
          company: job.company,
          type: job.type,
          workMode: job.workMode,
          location: job.location,
          description: job.description,
          requirements: job.requirements,
          deadline: job.deadline,
          status: job.status === "OPEN" ? "CLOSED" : "OPEN",
          skillIds: job.skills.map((s) => s.id),
        },
      }),
    );

  async function remove(job: MyJob) {
    const count = job.applicationCount;
    const note = `Its ${count} application${count === 1 ? " is" : "s are"} deleted too. This cannot be undone.`;
    if (await confirmAction(`Delete "${job.title}"?`, note, "Delete")) run(() => api(`/jobs/${job.id}`, { method: "DELETE" }));
  }
</script>

<svelte:head><title>My jobs · TCancy</title></svelte:head>

<div class="mb-8 flex flex-wrap items-end justify-between gap-4">
  <div>
    <h1 class="text-3xl font-medium tracking-tight">My jobs</h1>
    <p class="mt-1 text-muted-foreground">Openings you posted and the people who applied.</p>
  </div>
  {#if verified}<Button size="lg" href="/my-jobs/new">Post a job</Button>{/if}
</div>

{#if !verified}
  <div class="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
    <p class="text-sm text-amber-900">Your account needs alumni verification before you can post jobs.</p>
    <Button href="/verification">Go to verification</Button>
  </div>
{/if}

<div class="mb-4">
  <StatusTabs
    options={[
      { value: "", label: "All" },
      { value: "OPEN", label: "Open" },
      { value: "CLOSED", label: "Closed" },
    ]}
  />
</div>

{#if error}<p class="mb-4 text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}

{#if data.jobs.items.length}
  <ul class="space-y-3">
    {#each data.jobs.items as job (job.id)}
      <li animate:move transition:reveal>
        <Card.Root size="sm">
        <Card.Content class="flex-row flex flex-wrap items-center gap-x-6 gap-y-4">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <a href="/jobs/{job.id}" class="font-medium hover:text-brand">{job.title}</a>
            <Badge variant="secondary" class={badgeTone[job.status === "OPEN" ? "green" : "neutral"]}>{job.status === "OPEN" ? "Open" : "Closed"}</Badge>
          </div>
          <p class="mt-0.5 text-sm text-muted-foreground">
            {job.company} · {jobTypeLabel[job.type]} · {workModeLabel[job.workMode]} · Posted {date(job.createdAt)}
            {#if job.deadline}· Apply before {job.deadline}{/if}
          </p>
        </div>
        <a
          href="/my-jobs/{job.id}/applicants"
          class="w-24 rounded-xl bg-brand-soft py-2 text-center text-brand transition hover:bg-brand hover:text-white"
        >
          <span class="block text-xl leading-tight font-medium">{job.applicationCount}</span>
          <span class="text-xs">applicant{job.applicationCount === 1 ? "" : "s"}</span>
        </a>
        <div class="flex gap-1">
          <Button variant="outline" href="/my-jobs/{job.id}/edit">Edit</Button>
          <Button variant="ghost" onclick={() => toggle(job)}>{job.status === "OPEN" ? "Close" : "Reopen"}</Button>
          <Button variant="destructive" onclick={() => remove(job)}>Delete</Button>
        </div>
      </Card.Content>
        </Card.Root>
      </li>
    {/each}
  </ul>
  <PageNav page={data.jobs.page} totalPages={data.jobs.totalPages} />
{:else}
  <Empty.Root class="rounded-xl border bg-card">
    <Empty.Header>
      <Empty.Title>No jobs here yet</Empty.Title>
      <Empty.Description>Jobs you post show up here with their applicants.</Empty.Description>
    </Empty.Header>
  </Empty.Root>
{/if}
