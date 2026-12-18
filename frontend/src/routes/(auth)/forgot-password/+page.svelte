<script lang="ts">
  import { api } from "#lib/api/client.ts";
  import Button from "#lib/components/ui/Button.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import { cardClass, inputClass } from "#lib/components/ui/styles.ts";
  import { reveal } from "#lib/utils/motion.ts";

  let email = $state("");
  let error = $state("");
  let busy = $state(false);
  let sent = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    error = "";
    try {
      await api("/auth/forgot-password", { method: "POST", body: { email } });
      sent = true;
    } catch (err) {
      error = err instanceof Error ? err.message : "Could not send the link.";
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head><title>Forgot password · TCancy</title></svelte:head>

<div class="{cardClass} p-8">
  {#if sent}
    <div role="status">
      <h1 class="text-2xl font-medium tracking-tight">Check your email</h1>
      <p class="mt-2 text-sm text-muted">
        If <span class="font-medium break-all text-ink">{email}</span> is registered, a link to choose a new password is on its way.
        It expires in 30 minutes. Check your spam folder too.
      </p>
    </div>
  {:else}
    <h1 class="text-2xl font-medium tracking-tight">Forgot your password?</h1>
    <p class="mt-1 mb-6 text-sm text-muted">Enter your account email and we send you a link to choose a new one.</p>
    <form onsubmit={submit} class="space-y-4">
      <Field label="Email">
        <input class={inputClass} type="email" bind:value={email} required autocomplete="email" />
      </Field>
      {#if error}<p class="text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}
      <Button type="submit" block disabled={busy}>{busy ? "Sending…" : "Send link"}</Button>
    </form>
  {/if}
  <p class="mt-6 text-center text-sm text-muted">
    <a href="/login" class="font-medium text-brand hover:underline">Back to log in</a>
  </p>
</div>
