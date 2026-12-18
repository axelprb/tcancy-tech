<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { page } from "$app/state";
  import { api, fieldErrors, openFile } from "#lib/api/client.ts";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import PageNav from "#lib/components/common/PageNav.svelte";
  import StatusTabs from "#lib/components/common/StatusTabs.svelte";
  import * as Field from "#lib/components/ui/field/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { date, initials } from "#lib/utils/format.ts";
  import type { PageProps } from "./$types";
  import { move, reveal } from "#lib/utils/motion.ts";

  let { data }: PageProps = $props();
  const tone = { PENDING: "amber", VERIFIED: "green", REJECTED: "red" } as const;

  let rejecting = $state<string | null>(null);
  let reason = $state("");
  let error = $state("");
  let busy = $state(false);

  async function decide(id: string, decision: "VERIFIED" | "REJECTED") {
    busy = true;
    error = "";
    try {
      await api(`/admin/alumni/${id}`, { method: "PATCH", body: decision === "REJECTED" ? { decision, reason } : { decision } });
      rejecting = null;
      reason = "";
      await invalidate("app:alumni");
    } catch (e) {
      error = fieldErrors(e).reason ?? (e instanceof Error ? e.message : "Could not save the decision.");
    } finally {
      busy = false;
    }
  }

</script>

<svelte:head><title>Alumni verification queue · TCancy</title></svelte:head>

<div class="mb-8">
  <h1 class="text-3xl font-medium tracking-tight">Alumni verification</h1>
  <p class="mt-1 text-muted-foreground">Check each proof, then approve or reject. The alumnus gets an email with your decision.</p>
</div>

<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
  <StatusTabs
    options={[
      { value: "", label: "Waiting" },
      { value: "VERIFIED", label: "Verified" },
      { value: "REJECTED", label: "Rejected" },
      { value: "ALL", label: "All" },
    ]}
  />
  <!-- A plain GET form: SvelteKit turns it into ?q=…, keeping the status tab. -->
  <form role="search" class="flex gap-2">
    {#if page.url.searchParams.get("status")}<input type="hidden" name="status" value={page.url.searchParams.get("status")} />{/if}
    <label class="sr-only" for="q">Search by name or email</label>
    <Input id="q" name="q" value={data.q} placeholder="Name or email" class="w-56" />
    <Button size="lg" variant="outline" type="submit">Search</Button>
  </form>
</div>

{#if error}<p class="mb-4 text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}

{#if data.alumni.items.length}
  <ul class="space-y-3">
    {#each data.alumni.items as person (person.id)}
      <li animate:move transition:reveal>
        <Card.Root size="sm">
        <Card.Content class="block">
        <div class="flex flex-wrap items-center gap-4">
          <span class="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft font-medium text-brand">
            {initials(person.name)}
          </span>
          <div class="min-w-0 flex-1">
            <p class="font-medium">{person.name}</p>
            <p class="truncate text-sm text-muted-foreground">{person.email} · Joined {date(person.createdAt)}</p>
            {#if person.company || person.classYear}
              <p class="text-sm text-muted-foreground">
                {[person.company, person.classYear && `Class of ${person.classYear}`].filter(Boolean).join(" · ")}
              </p>
            {/if}
          </div>
          {#if person.alumniStatus}
            <Badge variant="secondary" class={badgeTone[tone[person.alumniStatus]]}>{person.alumniStatus === "PENDING" ? "Waiting" : person.alumniStatus === "VERIFIED" ? "Verified" : "Rejected"}</Badge>
          {:else}
            <Badge variant="secondary" class={badgeTone.neutral}>No proof yet</Badge>
          {/if}
          {#if person.hasProof}
            <Button variant="outline" onclick={() => openFile(`/admin/alumni/${person.id}/proof`)}>View proof</Button>
          {/if}
          {#if person.alumniStatus === "PENDING"}
            <Button disabled={busy} onclick={() => decide(person.id, "VERIFIED")}>Approve</Button>
            <Button variant="destructive" onclick={() => ((rejecting = person.id), (reason = ""))}>Reject</Button>
          {/if}
        </div>

        {#if person.alumniStatus === "REJECTED" && person.rejectionReason}
          <p class="mt-3 text-sm text-muted-foreground">Reason sent: {person.rejectionReason}</p>
        {/if}

        {#if rejecting === person.id}
          <form
            transition:reveal
            class="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4"
            onsubmit={(e) => (e.preventDefault(), decide(person.id, "REJECTED"))}
          >
            <Field.Field class="min-w-64 flex-1">
              <Field.Label for="reason-{person.id}">Reason (sent to {person.name.split(" ")[0]} by email)</Field.Label>
              <!-- svelte-ignore a11y_autofocus -->
              <Input id="reason-{person.id}" bind:value={reason} required maxlength={500} autofocus placeholder="e.g. The document is unreadable" />
            </Field.Field>
            <Button variant="destructive" type="submit" size="lg" disabled={busy || !reason.trim()}>Send rejection</Button>
            <Button size="lg" variant="ghost" type="button" onclick={() => (rejecting = null)}>Cancel</Button>
          </form>
        {/if}
      </Card.Content>
        </Card.Root>
      </li>
    {/each}
  </ul>
  <PageNav page={data.alumni.page} totalPages={data.alumni.totalPages} />
{:else}
  <Empty.Root class="rounded-xl border bg-card">
    <Empty.Header>
      <Empty.Title>Nothing here</Empty.Title>
      <Empty.Description>New proofs show up in Waiting as soon as alumni upload them.</Empty.Description>
    </Empty.Header>
  </Empty.Root>
{/if}
