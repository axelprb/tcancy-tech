<script lang="ts">
  import { invalidate } from "$app/navigation";
  import DocumentSection from "#lib/components/documents/DocumentSection.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const onChange = () => invalidate("app:documents");
</script>

<svelte:head><title>Documents · TCancy</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
  <div>
    <h1 class="text-3xl font-medium tracking-tight">Documents</h1>
    <p class="mt-1 text-muted-foreground">Only you and the owners of jobs you apply to can open these files.</p>
  </div>
  <DocumentSection
    type="CV"
    title="CVs"
    text="Keep a few versions and pick one each time you apply."
    documents={data.documents.filter((d) => d.type === "CV")}
    {onChange}
  />
  <DocumentSection
    type="VIDEO"
    title="Introduction videos"
    text="Optional. A minute about yourself that you can attach to an application."
    documents={data.documents.filter((d) => d.type === "VIDEO")}
    {onChange}
  />
</div>
