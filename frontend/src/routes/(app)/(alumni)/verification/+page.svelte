<script lang="ts">
  import { api } from "#lib/api/client.ts";
  import Badge from "#lib/components/ui/Badge.svelte";
  import Button from "#lib/components/ui/Button.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import { cardClass, inputClass } from "#lib/components/ui/styles.ts";
  import { auth } from "#lib/state/auth.svelte.ts";
  import type { User } from "#lib/types/api.ts";
  import { reveal } from "#lib/utils/motion.ts";

  const status = $derived(auth.user?.alumniStatus ?? null);
  const types = ["application/pdf", "image/png", "image/jpeg"];

  let error = $state("");
  let busy = $state(false);

  async function upload(e: SubmitEvent) {
    e.preventDefault();
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const file = form.get("file") as File;
    if (!types.includes(file.type)) return (error = "Proof must be a PDF, PNG or JPG.");
    if (file.size > 2 * 1024 * 1024) return (error = "Proof must be 2 MB or smaller.");
    busy = true;
    error = "";
    try {
      auth.user = (await api<{ user: User }>("/alumni/proof", { method: "POST", form })).user;
    } catch (err) {
      error = err instanceof Error ? err.message : "Could not upload.";
    } finally {
      busy = false;
    }
  }

  const steps = ["Upload proof", "Admin review", "Post jobs"];
  const reached = $derived(status === "VERIFIED" ? 2 : status === "PENDING" ? 1 : 0);
</script>

<svelte:head><title>Alumni verification · TCancy</title></svelte:head>

<div class="mx-auto max-w-2xl">
  <h1 class="text-3xl font-medium tracking-tight">Alumni verification</h1>
  <p class="mt-1 text-muted">
    Only verified HMTC ITS alumni can post jobs. Upload one proof, such as your diploma, transcript or alumni card.
  </p>

  <ol class="mt-8 grid grid-cols-3 gap-2 text-sm">
    {#each steps as step, i (step)}
      <li class="border-t-2 pt-2 {i <= reached ? 'border-brand font-medium text-ink' : 'border-line text-muted'}">
        {i + 1}. {step}
      </li>
    {/each}
  </ol>

  <section class="{cardClass} mt-6 p-6 sm:p-8">
    {#if status === "VERIFIED"}
      <Badge tone="green">Verified</Badge>
      <h2 class="mt-3 text-xl font-medium">You can post jobs now</h2>
      <p class="mt-1 mb-6 text-muted">Applicants who apply to your openings show up under My jobs.</p>
      <Button href="/my-jobs/new">Post a job</Button>
    {:else}
      {#if status === "PENDING"}
        <Badge tone="amber">Waiting for review</Badge>
        <h2 class="mt-3 text-xl font-medium">Your proof is with the admin</h2>
        <p class="mt-1 text-muted">You get an email when it is reviewed. Uploading again replaces the current file.</p>
      {:else if status === "REJECTED"}
        <Badge tone="red">Not accepted</Badge>
        <h2 class="mt-3 text-xl font-medium">Your last proof was not accepted</h2>
        {#if auth.user?.rejectionReason}
          <p class="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">Reason: {auth.user.rejectionReason}</p>
        {/if}
        <p class="mt-3 text-muted">Upload a clearer or different proof below.</p>
      {:else}
        <h2 class="text-xl font-medium">Upload your proof</h2>
        <p class="mt-1 text-muted">The admin checks it by hand, usually within a few days.</p>
      {/if}

      <form onsubmit={upload} class="mt-6 space-y-4 border-t border-line pt-6">
        <Field label="Proof file" hint="PDF, PNG or JPG, up to 2 MB">
          <input
            class="{inputClass} file:mr-3 file:rounded-md file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand"
            type="file"
            name="file"
            accept="application/pdf,image/png,image/jpeg"
            required
          />
        </Field>
        {#if error}<p class="text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}
        <Button type="submit" disabled={busy}>{busy ? "Uploading…" : status ? "Upload new proof" : "Upload proof"}</Button>
      </form>
    {/if}
  </section>
</div>
