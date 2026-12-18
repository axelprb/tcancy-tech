<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { api, openFile } from "#lib/api/client.ts";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import PageNav from "#lib/components/common/PageNav.svelte";
  import StatusTabs from "#lib/components/common/StatusTabs.svelte";
  import { confirmAction } from "#lib/state/confirm.svelte.ts";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import { applicationStatusLabel, applicationStatusTone, date } from "#lib/utils/format.ts";
  import type { PageProps } from "./$types";
  import { move, reveal } from "#lib/utils/motion.ts";

  let { data }: PageProps = $props();
  let error = $state("");

  async function withdraw(id: string) {
    if (!(await confirmAction("Withdraw this application?", "The job owner will no longer see it.", "Withdraw"))) return;
    error = "";
    try {
      await api(`/me/applications/${id}`, { method: "DELETE" });
      await invalidate("app:applications");
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not withdraw.";
    }
  }
</script>

<svelte:head><title>My applications · TCancy</title></svelte:head>

<div class="mb-8 flex flex-wrap items-end justify-between gap-4">
  <div>
    <h1 class="text-3xl font-medium tracking-tight">My applications</h1>
    <p class="mt-1 text-muted-foreground">You get an email each time a job owner updates your status.</p>
  </div>
  <StatusTabs
    options={[
      { value: "", label: "All" },
      { value: "SUBMITTED", label: "Submitted" },
      { value: "REVIEWED", label: "Reviewed" },
      { value: "ACCEPTED", label: "Accepted" },
      { value: "REJECTED", label: "Rejected" },
    ]}
  />
</div>

{#if error}<p class="mb-4 text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}

{#if data.applications.items.length}
  <ul class="space-y-3">
    {#each data.applications.items as app (app.id)}
      <li animate:move transition:reveal>
        <Card.Root size="sm">
        <Card.Content class="flex-row flex flex-wrap items-center gap-4">
        <div class="min-w-0 flex-1 basis-48">
          <a href="/me/applications/{app.id}" class="font-medium hover:text-brand">{app.job.title}</a>
          <p class="text-sm text-muted-foreground">
            {app.job.company} · Applied {date(app.createdAt)}{#if app.job.status === "CLOSED"} · Job closed{/if}
          </p>
        </div>
        <Badge variant="secondary" class={badgeTone[applicationStatusTone[app.status]]}>{applicationStatusLabel[app.status]}</Badge>
        <div class="flex gap-2">
          <Button variant="outline" href="/me/applications/{app.id}">Details</Button>
          <Button variant="outline" onclick={() => openFile(`/applications/${app.id}/cv`)}>View CV</Button>
          {#if app.status === "SUBMITTED"}
            <Button variant="destructive" onclick={() => withdraw(app.id)}>Withdraw</Button>
          {/if}
        </div>
      </Card.Content>
        </Card.Root>
      </li>
    {/each}
  </ul>
  <PageNav page={data.applications.page} totalPages={data.applications.totalPages} />
{:else}
  <Empty.Root class="rounded-xl border bg-card">
    <Empty.Header>
      <Empty.Title>No applications here yet</Empty.Title>
      <Empty.Description>Find an opening and apply with your PDF CV.</Empty.Description>
    </Empty.Header>
    <Empty.Content><Button size="lg" href="/jobs">Browse jobs</Button></Empty.Content>
  </Empty.Root>
{/if}
