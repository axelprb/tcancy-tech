<script lang="ts">
  import { api } from "#lib/api/client.ts";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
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
  <p class="mt-1 text-muted-foreground">
    Only verified HMTC ITS alumni can post jobs. Upload one proof, such as your diploma, transcript or alumni card.
  </p>

  <ol class="mt-8 grid grid-cols-3 gap-2 text-sm">
    {#each steps as step, i (step)}
      <li class="border-t-2 pt-2 {i <= reached ? 'border-brand font-medium text-ink' : 'border-line text-muted-foreground'}">
        {i + 1}. {step}
      </li>
    {/each}
  </ol>

  <Card.Root class="mt-6">
    <Card.Content class="block">
    {#if status === "VERIFIED"}
      <Badge variant="secondary" class={badgeTone.green}>Verified</Badge>
      <h2 class="mt-3 text-xl font-medium">You can post jobs now</h2>
      <p class="mt-1 mb-6 text-muted-foreground">Applicants who apply to your openings show up under My jobs.</p>
      <Button size="lg" href="/my-jobs/new">Post a job</Button>
    {:else}
      {#if status === "PENDING"}
        <Badge variant="secondary" class={badgeTone.amber}>Waiting for review</Badge>
        <h2 class="mt-3 text-xl font-medium">Your proof is with the admin</h2>
        <p class="mt-1 text-muted-foreground">You get an email when it is reviewed. Uploading again replaces the current file.</p>
      {:else if status === "REJECTED"}
        <Badge variant="secondary" class={badgeTone.red}>Not accepted</Badge>
        <h2 class="mt-3 text-xl font-medium">Your last proof was not accepted</h2>
        {#if auth.user?.rejectionReason}
          <p class="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">Reason: {auth.user.rejectionReason}</p>
        {/if}
        <p class="mt-3 text-muted-foreground">Upload a clearer or different proof below.</p>
      {:else}
        <h2 class="text-xl font-medium">Upload your proof</h2>
        <p class="mt-1 text-muted-foreground">The admin checks it by hand, usually within a few days.</p>
      {/if}

      <form onsubmit={upload} class="mt-6 flex flex-col items-start gap-5 border-t pt-6">
        <Field.Field>
          <Field.Label for="proof-file">Proof file</Field.Label>
          <Input id="proof-file" type="file" name="file" accept="application/pdf,image/png,image/jpeg" required />
          <Field.Description>PDF, PNG or JPG, up to 2 MB</Field.Description>
        </Field.Field>
        {#if error}<p class="text-sm text-destructive" role="alert" transition:reveal>{error}</p>{/if}
        <Button size="lg" type="submit" disabled={busy}>
          {#if busy}<Spinner />{/if}{busy ? "Uploading…" : status ? "Upload new proof" : "Upload proof"}
        </Button>
      </form>
    {/if}
    </Card.Content>
  </Card.Root>
</div>
