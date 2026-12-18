<!-- Pick a saved document or choose a new file. The parent reads `selected` (a document id) or `file`. -->
<script lang="ts">
  import type { Document, DocumentType } from "../../types/api.ts";
  import { documentRules } from "../../utils/documents.ts";
  import { reveal } from "../../utils/motion.ts";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import * as NativeSelect from "#lib/components/ui/native-select/index.js";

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

<Field.Field>
  <Field.Label for="document-{type}">{label}</Field.Label>
  {#if documents.length || optional}
    <NativeSelect.Root id="document-{type}" bind:value={selected} class="w-full">
      {#if optional}<NativeSelect.Option value="">No video</NativeSelect.Option>{/if}
      {#each documents as doc (doc.id)}<NativeSelect.Option value={doc.id}>{doc.name}</NativeSelect.Option>{/each}
      {#if !full}<NativeSelect.Option value="new">Upload a new file…</NativeSelect.Option>{/if}
    </NativeSelect.Root>
  {:else}
    {@render picker(`document-${type}`)}
    <Field.Description>{rules.formats}, up to {rules.maxMb} MB</Field.Description>
  {/if}
</Field.Field>
{#if (documents.length || optional) && selected === "new"}
  <div transition:reveal>
    <Field.Field>
      <Field.Label for="document-{type}-new">New {type === "CV" ? "CV" : "video"}</Field.Label>
      {@render picker(`document-${type}-new`)}
      <Field.Description>{rules.formats}, up to {rules.maxMb} MB</Field.Description>
    </Field.Field>
  </div>
{/if}

{#snippet picker(id: string)}
  <Input {id} type="file" accept={rules.accept} required onchange={(e) => (file = e.currentTarget.files?.[0])} />
{/snippet}
