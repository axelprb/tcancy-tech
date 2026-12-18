<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { openFile } from "#lib/api/client.ts";
  import StatusForm from "#lib/components/applications/StatusForm.svelte";
  import VideoButton from "#lib/components/documents/VideoButton.svelte";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import PageNav from "#lib/components/common/PageNav.svelte";
  import StatusTabs from "#lib/components/common/StatusTabs.svelte";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import { applicationStatusLabel, applicationStatusTone, date, initials } from "#lib/utils/format.ts";
  import type { PageProps } from "./$types";
  import { move, reveal } from "#lib/utils/motion.ts";

  let { data }: PageProps = $props();
</script>

<svelte:head><title>Applicants for {data.job.title} · TCancy</title></svelte:head>

<a href="/my-jobs" class="text-sm text-muted-foreground hover:text-ink">← My jobs</a>
<div class="mt-4 mb-8 flex flex-wrap items-end justify-between gap-4">
  <div>
    <h1 class="text-3xl font-medium tracking-tight">Applicants</h1>
    <p class="mt-1 text-muted-foreground">
      {data.job.title} at {data.job.company} · {data.applications.total} total. Each status change emails the applicant.
    </p>
  </div>
  <StatusTabs
    options={[
      { value: "", label: "All" },
      { value: "SUBMITTED", label: "New" },
      { value: "REVIEWED", label: "Reviewed" },
      { value: "ACCEPTED", label: "Accepted" },
      { value: "REJECTED", label: "Rejected" },
    ]}
  />
</div>

{#if data.applications.items.length}
  <ul class="space-y-3">
    {#each data.applications.items as app (app.id)}
      <li animate:move transition:reveal>
        <Card.Root size="sm">
        <Card.Content class="block">
        <div class="flex flex-wrap items-center gap-4">
          <span class="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft font-medium text-brand">
            {initials(app.applicant.name)}
          </span>
          <div class="min-w-0 flex-1 basis-48">
            <p class="font-medium">{app.applicant.name}</p>
            <p class="truncate text-sm text-muted-foreground">
              <a href="mailto:{app.applicant.email}" class="hover:text-brand">{app.applicant.email}</a> · Applied {date(app.createdAt)}
            </p>
          </div>
          <Badge variant="secondary" class={badgeTone[applicationStatusTone[app.status]]}>{applicationStatusLabel[app.status]}</Badge>
          <Button variant="outline" onclick={() => openFile(`/applications/${app.id}/cv`)}>Open CV</Button>
          {#if app.hasVideo}<VideoButton path="/applications/{app.id}/video" title="Video from {app.applicant.name}" />{/if}
        </div>
        {#if app.applicant.classYear || app.applicant.phone || app.applicant.skills.length}
          <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
            {#if app.applicant.classYear}<span>Class of {app.applicant.classYear}</span>{/if}
            {#if app.applicant.phone}<a href="tel:{app.applicant.phone}" class="hover:text-brand">{app.applicant.phone}</a>{/if}
            {#each app.applicant.skills as skill (skill.id)}<Badge variant="secondary" class={badgeTone.neutral}>{skill.name}</Badge>{/each}
          </div>
        {/if}
        {#if app.coverNote}
          <p class="mt-4 border-t border-line pt-4 text-sm whitespace-pre-line text-ink/80">{app.coverNote}</p>
        {/if}
        {#if app.status !== "REJECTED"}
          <StatusForm application={app} onUpdated={() => invalidate("app:applicants")} />
        {/if}
      </Card.Content>
        </Card.Root>
      </li>
    {/each}
  </ul>
  <PageNav page={data.applications.page} totalPages={data.applications.totalPages} />
{:else}
  <Empty.Root class="rounded-xl border bg-card">
    <Empty.Header>
      <Empty.Title>No applicants here yet</Empty.Title>
      <Empty.Description>You get an email as soon as someone applies.</Empty.Description>
    </Empty.Header>
  </Empty.Root>
{/if}
