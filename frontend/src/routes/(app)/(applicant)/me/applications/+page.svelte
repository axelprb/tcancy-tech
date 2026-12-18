<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { api, openFile } from "#lib/api/client.ts";
  import Badge from "#lib/components/ui/Badge.svelte";
  import Button from "#lib/components/ui/Button.svelte";
  import Pagination from "#lib/components/ui/Pagination.svelte";
  import StatusTabs from "#lib/components/ui/StatusTabs.svelte";
  import { cardClass } from "#lib/components/ui/styles.ts";
  import { applicationStatusLabel, applicationStatusTone, date } from "#lib/utils/format.ts";
  import type { PageProps } from "./$types";
  import { move, reveal } from "#lib/utils/motion.ts";

  let { data }: PageProps = $props();
  let error = $state("");

  async function withdraw(id: string) {
    if (!confirm("Withdraw this application? The job owner will no longer see it.")) return;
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
    <p class="mt-1 text-muted">You get an email each time a job owner updates your status.</p>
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
      <li animate:move transition:reveal class="{cardClass} flex flex-wrap items-center gap-4 p-5">
        <div class="min-w-0 flex-1 basis-48">
          <a href="/me/applications/{app.id}" class="font-medium hover:text-brand">{app.job.title}</a>
          <p class="text-sm text-muted">
            {app.job.company} · Applied {date(app.createdAt)}{#if app.job.status === "CLOSED"} · Job closed{/if}
          </p>
        </div>
        <Badge tone={applicationStatusTone[app.status]}>{applicationStatusLabel[app.status]}</Badge>
        <div class="flex gap-2">
          <Button variant="secondary" size="sm" href="/me/applications/{app.id}">Details</Button>
          <Button variant="secondary" size="sm" onclick={() => openFile(`/applications/${app.id}/cv`)}>View CV</Button>
          {#if app.status === "SUBMITTED"}
            <Button variant="ghost" size="sm" class="text-red-600" onclick={() => withdraw(app.id)}>Withdraw</Button>
          {/if}
        </div>
      </li>
    {/each}
  </ul>
  <Pagination page={data.applications.page} totalPages={data.applications.totalPages} />
{:else}
  <div class="{cardClass} p-10 text-center">
    <p class="font-medium">No applications here yet</p>
    <p class="mt-1 mb-5 text-sm text-muted">Find an opening and apply with your PDF CV.</p>
    <Button href="/jobs">Browse jobs</Button>
  </div>
{/if}
