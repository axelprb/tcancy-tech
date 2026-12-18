<script lang="ts">
  import PageNav from "#lib/components/common/PageNav.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import * as NativeSelect from "#lib/components/ui/native-select/index.js";
  import { dateTime } from "#lib/utils/format.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  // Same keys as AUDIT_ACTIONS in backend/src/lib/audit.ts.
  const actionLabel: Record<string, string> = {
    LOGIN: "Logged in",
    LOGIN_FAILED: "Failed login",
    REGISTER: "Registered",
    LOGOUT: "Logged out",
    TOKEN_REUSED: "Session token reused",
    PASSWORD_CHANGE: "Changed password",
    PASSWORD_RESET: "Reset password",
    ALUMNI_DECISION: "Alumni decision",
    USER_STATUS: "Account status",
    ACCOUNT_DELETE: "Deleted account",
    JOB_CREATE: "Posted a job",
    JOB_UPDATE: "Edited a job",
    JOB_DELETE: "Deleted a job",
    APPLICATION_CREATE: "Applied",
    APPLICATION_WITHDRAW: "Withdrew an application",
    APPLICATION_STATUS: "Changed application status",
    FILE_VIEW: "Opened a CV or video",
    DOCUMENT_UPLOAD: "Uploaded a document",
    DOCUMENT_DELETE: "Deleted a document",
    TESTIMONIAL_MODERATE: "Moderated a testimonial",
  };

  // { from: "SUBMITTED", to: "ACCEPTED" } → "from SUBMITTED · to ACCEPTED"
  const describe = (details: Record<string, unknown> | null) =>
    details ? Object.entries(details).map(([k, v]) => `${k} ${v}`).join(" · ") : "";
</script>

<svelte:head><title>Audit log · TCancy</title></svelte:head>

<div class="mb-8">
  <h1 class="text-3xl font-medium tracking-tight">Audit log</h1>
  <p class="mt-1 text-muted-foreground">Who did what, newest first. Passwords, tokens and notes are never recorded.</p>
</div>

<!-- A plain GET form: SvelteKit turns it into ?action=…&from=…&to=…. -->
<Card.Root size="sm" class="mb-4">
  <Card.Content>
    <form class="flex flex-wrap items-end gap-3">
      <Field.Field class="w-56">
        <Field.Label for="action">Action</Field.Label>
        <NativeSelect.Root id="action" name="action" value={data.filter.action} class="w-full">
          <NativeSelect.Option value="">Every action</NativeSelect.Option>
          {#each Object.entries(actionLabel) as [value, label] (value)}<NativeSelect.Option {value}>{label}</NativeSelect.Option>{/each}
        </NativeSelect.Root>
      </Field.Field>
      <Field.Field class="w-44">
        <Field.Label for="from">From</Field.Label>
        <Input id="from" name="from" type="date" value={data.filter.from} />
      </Field.Field>
      <Field.Field class="w-44">
        <Field.Label for="to">To</Field.Label>
        <Input id="to" name="to" type="date" value={data.filter.to} />
      </Field.Field>
      <Button size="lg" variant="outline" type="submit">Filter</Button>
      {#if data.filter.action || data.filter.from || data.filter.to}<Button size="lg" variant="ghost" href="/admin/audit">Clear</Button>{/if}
    </form>
  </Card.Content>
</Card.Root>

{#if data.logs.items.length}
  <Card.Root size="sm">
    <Card.Content class="block">
      <ul class="divide-y divide-line">
        {#each data.logs.items as log (log.id)}
          <li class="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
            <time class="w-full shrink-0 text-sm text-muted-foreground tabular-nums sm:w-40" datetime={log.createdAt}>{dateTime(log.createdAt)}</time>
            <div class="min-w-0 flex-1">
              <p class="font-medium">{actionLabel[log.action] ?? log.action}</p>
              <p class="truncate text-sm text-muted-foreground">
                {#if log.actor}{log.actor.name} ({log.actor.email}){:else if log.actorRole || log.action === "ACCOUNT_DELETE"}A deleted account{:else}Someone not logged in{/if}
                {#if log.actorRole}· {log.actorRole.toLowerCase()}{/if}
                {#if log.targetType}· {log.targetType} {log.targetId?.slice(0, 8)}{/if}
              </p>
              {#if log.details}<p class="text-sm text-muted-foreground">{describe(log.details)}</p>{/if}
            </div>
            {#if log.ip}<span class="font-mono text-xs text-muted-foreground">{log.ip}</span>{/if}
          </li>
        {/each}
      </ul>
    </Card.Content>
  </Card.Root>
  <PageNav page={data.logs.page} totalPages={data.logs.totalPages} />
{:else}
  <Empty.Root class="rounded-xl border bg-card">
    <Empty.Header>
      <Empty.Title>Nothing recorded</Empty.Title>
      <Empty.Description>No action matches these filters.</Empty.Description>
    </Empty.Header>
  </Empty.Root>
{/if}
