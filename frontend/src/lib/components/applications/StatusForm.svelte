<!-- Lets the job owner move an application to the next status, with an optional note for the applicant. -->
<script lang="ts">
  import { api } from "../../api/client.ts";
  import type { Application } from "../../types/api.ts";
  import { applicationStatusLabel, nextStatuses } from "../../utils/format.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Collapsible from "#lib/components/ui/collapsible/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import * as NativeSelect from "#lib/components/ui/native-select/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import { Textarea } from "#lib/components/ui/textarea/index.js";
  import { confirmAction } from "../../state/confirm.svelte.ts";
  import { reveal } from "../../utils/motion.ts";

  let { application, onUpdated }: { application: Application; onUpdated: () => Promise<void> } = $props();

  let open = $state(false);
  let error = $state("");
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const body = Object.fromEntries(new FormData(form));
    const name = application.applicant.name;
    if (body.status === "REJECTED" && !(await confirmAction(`Reject ${name}?`, `${name} gets an email. This cannot be undone.`, "Reject"))) return;
    busy = true;
    error = "";
    try {
      await api(`/applications/${application.id}/status`, { method: "PATCH", body });
      form.reset();
      open = false;
      await onUpdated();
    } catch (err) {
      error = err instanceof Error ? err.message : "Could not update the status.";
    } finally {
      busy = false;
    }
  }
</script>

<Collapsible.Root bind:open class="mt-4 border-t pt-4">
  <Collapsible.Trigger class="w-fit cursor-pointer text-sm font-medium text-brand">Update status</Collapsible.Trigger>
  <Collapsible.Content>
    <!-- global: the content is mounted by the Collapsible, not by a block in this file. -->
    <div transition:reveal|global>
      <form onsubmit={submit} class="grid gap-4 pt-4 sm:grid-cols-[12rem_1fr]">
        <Field.Field>
          <Field.Label for="status-{application.id}">New status</Field.Label>
          <NativeSelect.Root id="status-{application.id}" name="status" required class="w-full">
            <NativeSelect.Option value="">Choose a status</NativeSelect.Option>
            {#each nextStatuses[application.status] as status (status)}
              <NativeSelect.Option value={status}>{applicationStatusLabel[status]}</NativeSelect.Option>
            {/each}
          </NativeSelect.Root>
        </Field.Field>
        <Field.Field>
          <Field.Label for="note-{application.id}">Note to the applicant</Field.Label>
          <Textarea id="note-{application.id}" name="note" maxlength={500} />
          <Field.Description>Optional, up to 500 characters. Sent by email and shown in their timeline.</Field.Description>
        </Field.Field>
        <div class="sm:col-start-2">
          {#if error}<p class="mb-3 text-sm text-destructive" role="alert" transition:reveal>{error}</p>{/if}
          <Button type="submit" disabled={busy}>{#if busy}<Spinner />{/if}{busy ? "Saving…" : "Save and email"}</Button>
        </div>
      </form>
    </div>
  </Collapsible.Content>
</Collapsible.Root>
