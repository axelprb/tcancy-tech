<!-- Pick a saved document or choose a new file. The parent reads `selected` (a document id) or `file`. -->
<script lang="ts">
  import type { Document, DocumentType } from "../../types/api.ts";
  import { documentRules } from "../../utils/documents.ts";
  import { reveal } from "../../utils/motion.ts";
  import Field from "../ui/Field.svelte";
  import { fileInputClass, inputClass } from "../ui/styles.ts";

  type Props = {
    type: DocumentType;
    label: string;
    documents: Document[];
    optional?: boolean;
    selected: string;
    file: File | undefined;
  };
  let { type, label, documents, optional = false, selected = $bindable(), file = $bindable() }: Props = $props();

  const rules = $derived(documentRules[type]);
  const full = $derived(documents.length >= rules.max);
</script>

<Field {label} hint={documents.length || optional ? undefined : `${rules.formats}, up to ${rules.maxMb} MB`}>
  {#if documents.length || optional}
    <select class={inputClass} bind:value={selected}>
      {#if optional}<option value="">No video</option>{/if}
      {#each documents as doc (doc.id)}<option value={doc.id}>{doc.name}</option>{/each}
      {#if !full}<option value="new">Upload a new file…</option>{/if}
    </select>
  {:else}
    {@render picker()}
  {/if}
</Field>
{#if (documents.length || optional) && selected === "new"}
  <div transition:reveal>
    <Field label="New {type === 'CV' ? 'CV' : 'video'}" hint="{rules.formats}, up to {rules.maxMb} MB">{@render picker()}</Field>
  </div>
{/if}

{#snippet picker()}
  <input class={fileInputClass} type="file" accept={rules.accept} required onchange={(e) => (file = e.currentTarget.files?.[0])} />
{/snippet}
