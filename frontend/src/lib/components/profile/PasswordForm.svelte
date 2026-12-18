<script lang="ts">
  import { fieldErrors } from "../../api/client.ts";
  import { changePassword } from "../../state/auth.svelte.ts";
  import Button from "../ui/Button.svelte";
  import Field from "../ui/Field.svelte";
  import { cardClass, inputClass } from "../ui/styles.ts";
  import { reveal } from "../../utils/motion.ts";

  let currentPassword = $state("");
  let newPassword = $state("");
  let errors = $state<Record<string, string>>({});
  let error = $state("");
  let saved = $state(false);
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    errors = {};
    error = "";
    saved = false;
    try {
      await changePassword(currentPassword, newPassword);
      currentPassword = newPassword = "";
      saved = true;
    } catch (err) {
      errors = fieldErrors(err);
      error = Object.keys(errors).length ? "" : err instanceof Error ? err.message : "Could not change the password.";
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={submit} class="{cardClass} space-y-5 p-6 sm:p-8">
  <div>
    <h2 class="text-lg font-medium">Change password</h2>
    <p class="mt-1 text-sm text-muted">This logs you out on your other devices.</p>
  </div>
  <div class="grid gap-5 sm:grid-cols-2">
    <Field label="Current password" error={errors.currentPassword}>
      <input class={inputClass} type="password" bind:value={currentPassword} required autocomplete="current-password" />
    </Field>
    <Field label="New password" error={errors.newPassword} hint="At least 8 characters, with a letter and a number.">
      <input class={inputClass} type="password" bind:value={newPassword} required minlength="8" autocomplete="new-password" />
    </Field>
  </div>
  <div class="flex flex-wrap items-center gap-4">
    <Button type="submit" variant="secondary" disabled={busy}>{busy ? "Saving…" : "Change password"}</Button>
    {#if error}<p class="text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}
    {#if saved}<p class="text-sm text-emerald-700" role="status" transition:reveal>Password changed.</p>{/if}
  </div>
</form>
