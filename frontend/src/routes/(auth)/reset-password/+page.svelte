<!-- Opened from the email: /reset-password#<token> -->
<script lang="ts">
  import { page } from "$app/state";
  import { api, fieldErrors } from "#lib/api/client.ts";
  import Button from "#lib/components/ui/Button.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import { cardClass, inputClass } from "#lib/components/ui/styles.ts";
  import { auth } from "#lib/state/auth.svelte.ts";
  import { reveal } from "#lib/utils/motion.ts";

  const token = $derived(page.url.hash.slice(1));

  let password = $state("");
  let errors = $state<Record<string, string>>({});
  let error = $state("");
  let busy = $state(false);
  let done = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    error = "";
    errors = {};
    try {
      await api("/auth/reset-password", { method: "POST", body: { token, password } });
      // The backend ended every session, including one open in this browser.
      auth.token = null;
      auth.user = null;
      done = true;
    } catch (err) {
      errors = fieldErrors(err);
      error = errors.password ? "" : err instanceof Error ? err.message : "Could not change the password.";
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head><title>New password · TCancy</title></svelte:head>

<div class="{cardClass} p-8">
  {#if done}
    <div role="status">
      <h1 class="text-2xl font-medium tracking-tight">Password changed</h1>
      <p class="mt-1 mb-6 text-sm text-muted">You were logged out on every device. Log in with your new password.</p>
    </div>
    <Button block href="/login">Log in</Button>
  {:else if !token}
    <h1 class="text-2xl font-medium tracking-tight">This link is incomplete</h1>
    <p class="mt-1 mb-6 text-sm text-muted">Open the full link from your email, or request a new one.</p>
    <Button block href="/forgot-password">Request a new link</Button>
  {:else}
    <h1 class="text-2xl font-medium tracking-tight">Choose a new password</h1>
    <p class="mt-1 mb-6 text-sm text-muted">This logs you out on every device.</p>
    <form onsubmit={submit} class="space-y-4">
      <Field label="New password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
        <input class={inputClass} type="password" bind:value={password} required minlength="8" autocomplete="new-password" />
      </Field>
      {#if error}
        <p class="text-sm text-red-600" role="alert" transition:reveal>
          {error}. <a href="/forgot-password" class="font-medium underline">Request a new link</a>
        </p>
      {/if}
      <Button type="submit" block disabled={busy}>{busy ? "Saving…" : "Change password"}</Button>
    </form>
  {/if}
</div>
