<!-- Lets the job owner move an application to the next status, with an optional note for the applicant. -->
<script lang="ts">
  import { api } from "../../api/client.ts";
  import type { Application } from "../../types/api.ts";
  import { applicationStatusLabel, nextStatuses } from "../../utils/format.ts";
  import Button from "../ui/Button.svelte";
  import Field from "../ui/Field.svelte";
  import { inputClass } from "../ui/styles.ts";
  import { reveal } from "../../utils/motion.ts";

  let { application, onUpdated }: { application: Application; onUpdated: () => Promise<void> } = $props();

  let open = $state(false);
  let error = $state("");
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const body = Object.fromEntries(new FormData(form));
    if (body.status === "REJECTED" && !confirm(`Reject ${application.applicant.name}? This cannot be undone.`)) return;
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

<details bind:open class="mt-4 border-t border-line pt-4">
  <summary class="w-fit cursor-pointer text-sm font-medium text-brand">Update status</summary>
  <form onsubmit={submit} class="mt-4 grid gap-4 sm:grid-cols-[12rem_1fr]">
    <Field label="New status">
      <select class={inputClass} name="status" required>
        <option value="">Choose a status</option>
        {#each nextStatuses[application.status] as status (status)}
          <option value={status}>{applicationStatusLabel[status]}</option>
        {/each}
      </select>
    </Field>
    <Field label="Note to the applicant" hint="Optional, up to 500 characters. Sent by email and shown in their timeline.">
      <textarea class={inputClass} name="note" rows="2" maxlength="500"></textarea>
    </Field>
    <div class="sm:col-start-2">
      {#if error}<p class="mb-3 text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}
      <Button type="submit" size="sm" disabled={busy}>{busy ? "Saving…" : "Save and email"}</Button>
    </div>
  </form>
</details>
