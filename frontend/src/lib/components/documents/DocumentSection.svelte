<!-- The applicant's CVs or videos: list, upload, open and delete. -->
<script lang="ts">
  import { api, openLink } from "../../api/client.ts";
  import type { Document, DocumentType } from "../../types/api.ts";
  import { documentRules, uploadDocument } from "../../utils/documents.ts";
  import { date } from "../../utils/format.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import { confirmAction } from "../../state/confirm.svelte.ts";
  import VideoButton from "./VideoButton.svelte";
  import { move, reveal } from "../../utils/motion.ts";

  type Props = { type: DocumentType; title: string; text: string; documents: Document[]; onChange: () => Promise<void> };
  let { type, title, text, documents, onChange }: Props = $props();

  const rules = $derived(documentRules[type]);
  let error = $state("");
  let busy = $state(false);

  async function run(action: () => Promise<unknown>) {
    busy = true;
    error = "";
    try {
      await action();
      await onChange();
    } catch (e) {
      error = e instanceof Error ? e.message : "Something went wrong.";
    } finally {
      busy = false;
    }
  }

  function upload(e: Event & { currentTarget: HTMLInputElement }) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (file) run(() => uploadDocument(type, file)).then(() => (input.value = ""));
  }

  async function remove(doc: Document) {
    const note = type === "VIDEO" ? "Job owners can no longer watch it." : "This cannot be undone.";
    if (await confirmAction(`Delete "${doc.name}"?`, note, "Delete")) run(() => api(`/me/documents/${doc.id}`, { method: "DELETE" }));
  }
</script>

<Card.Root>
  <Card.Header>
    <Card.Title><h2 class="text-lg font-medium">{title}</h2></Card.Title>
    <Card.Description>{text}</Card.Description>
    <Card.Action class="text-sm text-muted-foreground">{documents.length} of {rules.max}</Card.Action>
  </Card.Header>
  <Card.Content class="gap-5">

  {#if documents.length}
    <ul class="divide-y border-y">
      {#each documents as doc (doc.id)}
        <li animate:move transition:reveal class="flex flex-wrap items-center gap-3 py-4">
          <div class="min-w-0 flex-1 basis-48">
            <p class="truncate font-medium" title={doc.name}>{doc.name}</p>
            <p class="text-sm text-muted-foreground">Added {date(doc.createdAt)}{doc.inUse ? " · Used in an application" : ""}</p>
          </div>
          <div class="flex gap-2">
            {#if type === "VIDEO"}
              <VideoButton path="/me/documents/{doc.id}/link" title={doc.name} />
            {:else}
              <Button variant="outline" onclick={() => run(() => openLink(`/me/documents/${doc.id}/link`))}>Open</Button>
            {/if}
            {#if !doc.inUse}
              <Button variant="destructive" disabled={busy} onclick={() => remove(doc)}>Delete</Button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}

  {#if documents.length < rules.max}
    <Field.Field>
      <Field.Label for="upload-{type}">Upload a file</Field.Label>
      <Input id="upload-{type}" type="file" accept={rules.accept} disabled={busy} onchange={upload} />
      <Field.Description>{rules.formats}, up to {rules.maxMb} MB. Uploads as soon as you choose it.</Field.Description>
    </Field.Field>
  {/if}
  {#if busy}<p class="flex items-center gap-2 text-sm text-muted-foreground" role="status" transition:reveal><Spinner />Working…</p>{/if}
  {#if error}<p class="text-sm text-destructive" role="alert" transition:reveal>{error}</p>{/if}
  </Card.Content>
</Card.Root>
