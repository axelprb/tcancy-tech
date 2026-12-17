<!-- Opens a video in a dialog. `path` is an API endpoint that answers { url }, a link that works for a few minutes. -->
<script lang="ts">
  import { api } from "../../api/client.ts";
  import Button from "../ui/Button.svelte";

  let { path, title }: { path: string; title: string } = $props();

  let dialog: HTMLDialogElement;
  let url = $state("");
  let error = $state("");

  async function open() {
    error = "";
    dialog.showModal();
    try {
      url = (await api<{ url: string }>(path)).url;
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not open the video.";
    }
  }
</script>

<Button variant="secondary" size="sm" onclick={open}>Watch video</Button>

<!-- Clearing the url on close also stops the sound and the download. -->
<dialog
  bind:this={dialog}
  onclose={() => (url = "")}
  aria-label={title}
  class="m-auto w-[min(56rem,calc(100vw-2rem))] rounded-2xl bg-white p-4 text-ink backdrop:bg-ink/60"
>
  <div class="mb-3 flex items-center justify-between gap-4">
    <p class="truncate font-medium">{title}</p>
    <form method="dialog"><Button variant="ghost" size="sm">Close</Button></form>
  </div>
  {#if error}
    <p class="py-8 text-center text-sm text-red-600" role="alert">{error}</p>
  {:else}
    <div class="grid aspect-video max-h-[75vh] w-full place-items-center overflow-hidden rounded-xl bg-ink">
      {#if url}
        <!-- svelte-ignore a11y_media_has_caption -->
        <video src={url} controls autoplay playsinline class="size-full object-contain" onerror={() => (error = "This video cannot be played.")}></video>
      {:else}
        <p class="text-sm text-white">Loading…</p>
      {/if}
    </div>
  {/if}
</dialog>
