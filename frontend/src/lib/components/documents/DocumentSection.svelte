<!-- The applicant's CVs or videos: list, upload, open and delete. -->
<script lang="ts">
  import { api, openLink } from "../../api/client.ts";
  import type { Document, DocumentType } from "../../types/api.ts";
  import { documentRules, uploadDocument } from "../../utils/documents.ts";
  import { date } from "../../utils/format.ts";
  import Button from "../ui/Button.svelte";
  import { cardClass, fileInputClass } from "../ui/styles.ts";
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

  const remove = (doc: Document) =>
    confirm(`Delete "${doc.name}"?${type === "VIDEO" ? " Job owners can no longer watch it." : ""}`) &&
    run(() => api(`/me/documents/${doc.id}`, { method: "DELETE" }));
</script>

<section class="{cardClass} p-6 sm:p-8">
  <div class="flex flex-wrap items-baseline justify-between gap-2">
    <h2 class="text-lg font-medium">{title}</h2>
    <span class="text-sm text-muted">{documents.length} of {rules.max}</span>
  </div>
  <p class="mt-1 text-sm text-muted">{text}</p>

  {#if documents.length}
    <ul class="mt-5 divide-y divide-line border-y border-line">
      {#each documents as doc (doc.id)}
        <li animate:move transition:reveal class="flex flex-wrap items-center gap-3 py-4">
          <div class="min-w-0 flex-1 basis-48">
            <p class="truncate font-medium" title={doc.name}>{doc.name}</p>
            <p class="text-sm text-muted">Added {date(doc.createdAt)}{doc.inUse ? " · Used in an application" : ""}</p>
          </div>
          <div class="flex gap-2">
            {#if type === "VIDEO"}
              <VideoButton path="/me/documents/{doc.id}/link" title={doc.name} />
            {:else}
              <Button variant="secondary" size="sm" onclick={() => run(() => openLink(`/me/documents/${doc.id}/link`))}>Open</Button>
            {/if}
            {#if !doc.inUse}
              <Button variant="ghost" size="sm" class="text-red-600" disabled={busy} onclick={() => remove(doc)}>Delete</Button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}

  {#if documents.length < rules.max}
    <label class="mt-5 block text-sm font-medium">
      Upload a file
      <input class="{fileInputClass} mt-1.5" type="file" accept={rules.accept} disabled={busy} onchange={upload} />
      <span class="mt-1 block text-xs font-normal text-muted">{rules.formats}, up to {rules.maxMb} MB. Uploads as soon as you choose it.</span>
    </label>
  {/if}
  {#if busy}<p class="mt-3 text-sm text-muted" role="status" transition:reveal>Working…</p>{/if}
  {#if error}<p class="mt-3 text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}
</section>
