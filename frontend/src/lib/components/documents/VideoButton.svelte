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
  class="m-auto w-[min(56rem,calc(100vw-2rem))] rounded-2xl bg-white p-4 text-ink"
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

<!-- Fades and grows in, fades out; display and overlay stay until the exit ends (allow-discrete). -->
<style>
  dialog,
  dialog::backdrop {
    opacity: 0;
    transition:
      opacity 150ms var(--ease-out),
      scale 150ms var(--ease-out),
      display 150ms allow-discrete,
      overlay 150ms allow-discrete;
  }
  dialog {
    scale: 0.96;
  }
  dialog[open] {
    scale: 1;
  }
  dialog::backdrop {
    background-color: rgb(13 27 42 / 0.6);
  }
  dialog[open],
  dialog[open]::backdrop {
    opacity: 1;
    transition-duration: 220ms;
  }
  @starting-style {
    dialog[open],
    dialog[open]::backdrop {
      opacity: 0;
    }
    dialog[open] {
      scale: 0.96;
    }
  }
</style>
