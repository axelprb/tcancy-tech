<!-- Opens a video in a dialog. `path` is an API endpoint that answers { url }, a link that works for a few minutes. -->
<script lang="ts">
  import { api } from "../../api/client.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Dialog from "#lib/components/ui/dialog/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";

  let { path, title }: { path: string; title: string } = $props();

  let open = $state(false);
  let url = $state("");
  let error = $state("");

  // Fetch a fresh link on open; clearing the url on close also stops the sound and the download.
  async function onOpenChange(next: boolean) {
    url = "";
    error = "";
    if (!next) return;
    try {
      url = (await api<{ url: string }>(path)).url;
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not open the video.";
    }
  }
</script>

<Dialog.Root bind:open {onOpenChange}>
  <Dialog.Trigger>
    {#snippet child({ props })}<Button variant="outline" {...props}>Watch video</Button>{/snippet}
  </Dialog.Trigger>
  <Dialog.Content class="gap-4 p-4 sm:max-w-4xl">
    <Dialog.Header>
      <Dialog.Title class="truncate pr-8">{title}</Dialog.Title>
    </Dialog.Header>
    {#if error}
      <p class="py-8 text-center text-sm text-destructive" role="alert">{error}</p>
    {:else}
      <div class="grid aspect-video max-h-[75vh] w-full place-items-center overflow-hidden rounded-lg bg-ink">
        {#if url}
          <!-- svelte-ignore a11y_media_has_caption -->
          <video src={url} controls autoplay playsinline class="size-full object-contain" onerror={() => (error = "This video cannot be played.")}></video>
        {:else}
          <Spinner class="size-6 text-white" />
        {/if}
      </div>
    {/if}
  </Dialog.Content>
</Dialog.Root>
