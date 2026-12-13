<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { api, openFile } from "#lib/api/client.ts";
  import Badge from "#lib/components/ui/Badge.svelte";
  import Button from "#lib/components/ui/Button.svelte";
  import Pagination from "#lib/components/ui/Pagination.svelte";
  import StatusTabs from "#lib/components/ui/StatusTabs.svelte";
  import { cardClass, inputClass } from "#lib/components/ui/styles.ts";
  import type { ApplicationStatus } from "#lib/types/api.ts";
  import { applicationStatusLabel, applicationStatusTone, date, initials } from "#lib/utils/format.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let error = $state("");

  async function setStatus(id: string, status: ApplicationStatus) {
    error = "";
    try {
      await api(`/applications/${id}/status`, { method: "PATCH", body: { status } });
      await invalidate("app:applicants");
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not update the status.";
    }
  }
</script>

<svelte:head><title>Applicants for {data.job.title} · TCancy</title></svelte:head>

<a href="/my-jobs" class="text-sm text-muted hover:text-ink">← My jobs</a>
<div class="mt-4 mb-8 flex flex-wrap items-end justify-between gap-4">
  <div>
    <h1 class="text-3xl font-medium tracking-tight">Applicants</h1>
    <p class="mt-1 text-muted">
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

{#if error}<p class="mb-4 text-sm text-red-600" role="alert">{error}</p>{/if}

{#if data.applications.items.length}
  <ul class="space-y-3">
    {#each data.applications.items as app (app.id)}
      <li class="{cardClass} p-5">
        <div class="flex flex-wrap items-center gap-4">
          <span class="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft font-medium text-brand">
            {initials(app.applicant.name)}
          </span>
          <div class="min-w-0 flex-1">
            <p class="font-medium">{app.applicant.name}</p>
            <p class="truncate text-sm text-muted">
              <a href="mailto:{app.applicant.email}" class="hover:text-brand">{app.applicant.email}</a> · Applied {date(app.createdAt)}
            </p>
          </div>
          <Badge tone={applicationStatusTone[app.status]}>{applicationStatusLabel[app.status]}</Badge>
          <Button variant="secondary" size="sm" onclick={() => openFile(`/applications/${app.id}/cv`)}>Open CV</Button>
          <label class="text-sm">
            <span class="sr-only">Status for {app.applicant.name}</span>
            <select
              class="{inputClass} w-36"
              value={app.status}
              onchange={(e) => setStatus(app.id, e.currentTarget.value as ApplicationStatus)}
            >
              <option value="SUBMITTED" disabled>New</option>
              <option value="REVIEWED">Reviewed</option>
              <option value="ACCEPTED">Accepted</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </label>
        </div>
        {#if app.coverNote}
          <p class="mt-4 border-t border-line pt-4 text-sm whitespace-pre-line text-ink/80">{app.coverNote}</p>
        {/if}
      </li>
    {/each}
  </ul>
  <Pagination page={data.applications.page} totalPages={data.applications.totalPages} />
{:else}
  <div class="{cardClass} p-10 text-center">
    <p class="font-medium">No applicants here yet</p>
    <p class="mt-1 text-sm text-muted">You get an email as soon as someone applies.</p>
  </div>
{/if}
