<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { page } from "$app/state";
  import { toast } from "svelte-sonner";
  import { api } from "#lib/api/client.ts";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";
  import PageNav from "#lib/components/common/PageNav.svelte";
  import StatusTabs from "#lib/components/common/StatusTabs.svelte";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import * as NativeSelect from "#lib/components/ui/native-select/index.js";
  import { confirmAction } from "#lib/state/confirm.svelte.ts";
  import { date, initials } from "#lib/utils/format.ts";
  import { move, reveal } from "#lib/utils/motion.ts";
  import type { Role, User } from "#lib/types/api.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const roleLabel: Record<Role, string> = { APPLICANT: "Job seeker", ALUMNI: "Alumni", ADMIN: "Admin" };

  let busy = $state<string | null>(null);

  async function setStatus(user: User, status: User["status"]) {
    if (
      status === "SUSPENDED" &&
      !(await confirmAction(
        `Suspend ${user.name}?`,
        "They are logged out at once and cannot log in until you reactivate them. Their open jobs are hidden.",
        "Suspend",
      ))
    )
      return;
    busy = user.id;
    try {
      await api(`/admin/users/${user.id}/status`, { method: "PATCH", body: { status } });
      toast.success(status === "SUSPENDED" ? `${user.name} is suspended` : `${user.name} is active again`);
      await invalidate("app:users");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change the account.");
    } finally {
      busy = null;
    }
  }
</script>

<svelte:head><title>Users · TCancy</title></svelte:head>

<div class="mb-8">
  <h1 class="text-3xl font-medium tracking-tight">Users</h1>
  <p class="mt-1 text-muted-foreground">Every account. A suspended account is logged out and cannot log in. Each change emails the person.</p>
</div>

<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
  <StatusTabs
    options={[
      { value: "", label: "All" },
      { value: "ACTIVE", label: "Active" },
      { value: "SUSPENDED", label: "Suspended" },
    ]}
  />
  <!-- A plain GET form: SvelteKit turns it into ?role=…&q=…, keeping the status tab. -->
  <form role="search" class="flex flex-wrap gap-2">
    {#if page.url.searchParams.get("status")}<input type="hidden" name="status" value={page.url.searchParams.get("status")} />{/if}
    <label class="sr-only" for="role">Role</label>
    <NativeSelect.Root id="role" name="role" value={data.role}>
      <NativeSelect.Option value="">Every role</NativeSelect.Option>
      {#each Object.entries(roleLabel) as [value, label] (value)}<NativeSelect.Option {value}>{label}</NativeSelect.Option>{/each}
    </NativeSelect.Root>
    <label class="sr-only" for="q">Search by name or email</label>
    <Input id="q" name="q" value={data.q} placeholder="Name or email" class="w-56" />
    <Button size="lg" variant="outline" type="submit">Search</Button>
  </form>
</div>

{#if data.users.items.length}
  <ul class="space-y-3">
    {#each data.users.items as user (user.id)}
      <li animate:move transition:reveal>
        <Card.Root size="sm">
          <Card.Content class="flex-row flex-wrap items-center gap-4">
            <span class="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft font-medium text-brand">{initials(user.name)}</span>
            <div class="min-w-0 flex-1">
              <p class="font-medium">{user.name}</p>
              <p class="truncate text-sm text-muted-foreground">{user.email} · Joined {date(user.createdAt)}</p>
            </div>
            <Badge variant="secondary" class={badgeTone.brand}>{roleLabel[user.role]}</Badge>
            {#if user.status === "SUSPENDED"}<Badge variant="secondary" class={badgeTone.red}>Suspended</Badge>{/if}
            {#if user.role !== "ADMIN"}
              {#if user.status === "ACTIVE"}
                <Button variant="destructive" disabled={busy === user.id} onclick={() => setStatus(user, "SUSPENDED")}>Suspend</Button>
              {:else}
                <Button variant="outline" disabled={busy === user.id} onclick={() => setStatus(user, "ACTIVE")}>Reactivate</Button>
              {/if}
            {/if}
          </Card.Content>
        </Card.Root>
      </li>
    {/each}
  </ul>
  <PageNav page={data.users.page} totalPages={data.users.totalPages} />
{:else}
  <Empty.Root class="rounded-xl border bg-card">
    <Empty.Header>
      <Empty.Title>No accounts found</Empty.Title>
      <Empty.Description>Try another role, status or search.</Empty.Description>
    </Empty.Header>
  </Empty.Root>
{/if}
