<script lang="ts">
  import { goto } from "$app/navigation";
  import { toast } from "svelte-sonner";
  import { api } from "../../api/client.ts";
  import { auth } from "../../state/auth.svelte.ts";
  import { confirmAction } from "../../state/confirm.svelte.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";

  let password = $state("");
  let error = $state("");
  let busy = $state(false);

  // What goes with the account, so the dialog says it plainly.
  const loses =
    auth.user?.role === "ALUMNI"
      ? "your jobs, the applications sent to them and your proof file"
      : "your applications, CVs, videos and testimonials";

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (!(await confirmAction("Delete your account?", `This removes ${loses}. It cannot be undone.`, "Delete account"))) return;
    busy = true;
    error = "";
    try {
      await api("/me/account", { method: "DELETE", body: { password } });
      auth.token = null;
      auth.user = null;
      toast.success("Your account is deleted");
      await goto("/login");
    } catch (err) {
      error = err instanceof Error ? err.message : "Could not delete the account.";
    } finally {
      busy = false;
    }
  }
</script>

<Card.Root class="ring-destructive/30">
  <Card.Header>
    <Card.Title><h2 class="text-lg font-medium">Delete account</h2></Card.Title>
    <Card.Description>Removes {loses}. Type your password to confirm.</Card.Description>
  </Card.Header>
  <Card.Content>
    <form onsubmit={submit} class="flex flex-wrap items-end gap-4">
      <Field.Field class="w-full sm:w-72" data-invalid={!!error}>
        <Field.Label for="delete-password">Password</Field.Label>
        <Input id="delete-password" type="password" bind:value={password} required autocomplete="current-password" aria-invalid={!!error} />
        {#if error}<Field.Error>{error}</Field.Error>{/if}
      </Field.Field>
      <Button size="lg" type="submit" variant="destructive" disabled={busy || !password}>
        {#if busy}<Spinner />{/if}{busy ? "Deleting…" : "Delete account"}
      </Button>
    </form>
  </Card.Content>
</Card.Root>
