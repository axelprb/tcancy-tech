<!-- Apply with a saved or new CV, an optional video and a cover note. New files are saved to the applicant's documents. -->
<script lang="ts">
  import { untrack } from "svelte";
  import { api } from "../../api/client.ts";
  import type { Document, DocumentType } from "../../types/api.ts";
  import { uploadDocument } from "../../utils/documents.ts";
  import DocumentSelect from "../documents/DocumentSelect.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import { Textarea } from "#lib/components/ui/textarea/index.js";
  import { reveal } from "../../utils/motion.ts";

  let { jobId, documents, onApplied }: { jobId: string; documents: Document[]; onApplied: () => void } = $props();

  // A copy: files uploaded by this form are added, so trying again after an error does not upload them twice.
  let saved = $state(untrack(() => [...documents]));
  const ofType = (type: DocumentType) => saved.filter((d) => d.type === type);

  let cv = $state(untrack(() => ofType("CV")[0]?.id ?? "new")); // newest first
  let video = $state("");
  let cvFile = $state<File>();
  let videoFile = $state<File>();
  let coverNote = $state("");
  let error = $state("");
  let step = $state("");

  async function upload(type: DocumentType, file: File | undefined) {
    if (!file) throw new Error("Choose a file first.");
    step = type === "CV" ? "Uploading CV…" : "Uploading video…";
    const document = await uploadDocument(type, file);
    saved.unshift(document);
    return document.id;
  }

  async function apply(e: SubmitEvent) {
    e.preventDefault();
    error = "";
    step = "Sending…";
    try {
      if (cv === "new") cv = await upload("CV", cvFile);
      if (video === "new") video = await upload("VIDEO", videoFile);
      step = "Sending…";
      await api(`/jobs/${jobId}/applications`, {
        method: "POST",
        body: { cvDocumentId: cv, videoDocumentId: video || null, coverNote },
      });
      onApplied();
    } catch (err) {
      error = err instanceof Error ? err.message : "Could not apply.";
    } finally {
      step = "";
    }
  }
</script>

<form onsubmit={apply} class="flex flex-col gap-5">
  <DocumentSelect type="CV" label="CV" documents={ofType("CV")} bind:selected={cv} bind:file={cvFile} />
  <DocumentSelect type="VIDEO" label="Introduction video" documents={ofType("VIDEO")} optional bind:selected={video} bind:file={videoFile} />
  <Field.Field>
    <Field.Label for="apply-note">Cover note</Field.Label>
    <Textarea id="apply-note" bind:value={coverNote} class="min-h-28" maxlength={2000} />
    <Field.Description>Optional, up to 2000 characters</Field.Description>
  </Field.Field>
  {#if error}<p class="text-sm text-destructive" role="alert" transition:reveal>{error}</p>{/if}
  <Button class="w-full" size="lg" type="submit" disabled={!!step}>{#if step}<Spinner />{/if}{step || "Send application"}</Button>
</form>
