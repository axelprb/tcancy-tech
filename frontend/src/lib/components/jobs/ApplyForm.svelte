<!-- CV upload + cover note. Checks the PDF type and 2 MB limit before uploading (the backend checks again). -->
<script lang="ts">
  import { api } from "../../api/client.ts";
  import Button from "../ui/Button.svelte";
  import Field from "../ui/Field.svelte";
  import { inputClass } from "../ui/styles.ts";

  let { jobId, onApplied }: { jobId: string; onApplied: () => void } = $props();

  let error = $state("");
  let busy = $state(false);

  async function apply(e: SubmitEvent) {
    e.preventDefault();
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const cv = form.get("cv") as File;
    if (cv.type !== "application/pdf") return (error = "CV must be a PDF.");
    if (cv.size > 2 * 1024 * 1024) return (error = "CV must be 2 MB or smaller.");
    busy = true;
    error = "";
    try {
      await api(`/jobs/${jobId}/applications`, { method: "POST", form });
      onApplied();
    } catch (err) {
      error = err instanceof Error ? err.message : "Could not apply.";
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={apply} class="space-y-4">
  <Field label="CV" hint="PDF, up to 2 MB">
    <input
      class="{inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand"
      type="file"
      name="cv"
      accept="application/pdf"
      required
    />
  </Field>
  <Field label="Cover note" hint="Optional, up to 2000 characters">
    <textarea class={inputClass} name="coverNote" rows="5" maxlength="2000"></textarea>
  </Field>
  {#if error}<p class="text-sm text-red-600" role="alert">{error}</p>{/if}
  <Button type="submit" block disabled={busy}>{busy ? "Sending…" : "Send application"}</Button>
</form>
