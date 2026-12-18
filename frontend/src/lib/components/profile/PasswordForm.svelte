<script lang="ts">
  import { fieldErrors } from "../../api/client.ts";
  import { changePassword } from "../../state/auth.svelte.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import { toast } from "svelte-sonner";
  import { reveal } from "../../utils/motion.ts";

  let currentPassword = $state("");
  let newPassword = $state("");
  let errors = $state<Record<string, string>>({});
  let error = $state("");
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    errors = {};
    error = "";
    try {
      await changePassword(currentPassword, newPassword);
      currentPassword = newPassword = "";
      toast.success("Password changed");
    } catch (err) {
      errors = fieldErrors(err);
      error = Object.keys(errors).length ? "" : err instanceof Error ? err.message : "Could not change the password.";
    } finally {
      busy = false;
    }
  }
</script>

<Card.Root>
  <Card.Header>
    <Card.Title><h2 class="text-lg font-medium">Change password</h2></Card.Title>
    <Card.Description>This logs you out on your other devices.</Card.Description>
  </Card.Header>
  <Card.Content>
    <form onsubmit={submit} class="flex flex-col gap-6">
      <div class="grid gap-5 sm:grid-cols-2">
        <Field.Field data-invalid={!!errors.currentPassword}>
          <Field.Label for="current-password">Current password</Field.Label>
          <Input
            id="current-password"
            type="password"
            bind:value={currentPassword}
            required
            autocomplete="current-password"
            aria-invalid={!!errors.currentPassword}
          />
          {#if errors.currentPassword}<Field.Error>{errors.currentPassword}</Field.Error>{/if}
        </Field.Field>
        <Field.Field data-invalid={!!errors.newPassword}>
          <Field.Label for="new-password">New password</Field.Label>
          <Input
            id="new-password"
            type="password"
            bind:value={newPassword}
            required
            minlength={8}
            autocomplete="new-password"
            aria-invalid={!!errors.newPassword}
          />
          {#if errors.newPassword}<Field.Error>{errors.newPassword}</Field.Error>
          {:else}<Field.Description>At least 8 characters, with a letter and a number.</Field.Description>{/if}
        </Field.Field>
      </div>
      <div class="flex flex-wrap items-center gap-4">
        <Button size="lg" type="submit" variant="outline" disabled={busy}>
          {#if busy}<Spinner />{/if}{busy ? "Saving…" : "Change password"}
        </Button>
        {#if error}<p class="text-sm text-destructive" role="alert" transition:reveal>{error}</p>{/if}
      </div>
    </form>
  </Card.Content>
</Card.Root>
