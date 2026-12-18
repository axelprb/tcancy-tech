<!-- Opened from the email: /reset-password#<token> -->
<script lang="ts">
  import { page } from "$app/state";
  import { api, fieldErrors } from "#lib/api/client.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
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

<Card.Root>
  {#if done}
    <Card.Header role="status">
      <Card.Title><h1 class="text-2xl font-medium tracking-tight">Password changed</h1></Card.Title>
      <Card.Description>You were logged out on every device. Log in with your new password.</Card.Description>
    </Card.Header>
    <Card.Content><Button class="w-full" size="lg" href="/login">Log in</Button></Card.Content>
  {:else if !token}
    <Card.Header>
      <Card.Title><h1 class="text-2xl font-medium tracking-tight">This link is incomplete</h1></Card.Title>
      <Card.Description>Open the full link from your email, or request a new one.</Card.Description>
    </Card.Header>
    <Card.Content><Button class="w-full" size="lg" href="/forgot-password">Request a new link</Button></Card.Content>
  {:else}
    <Card.Header>
      <Card.Title><h1 class="text-2xl font-medium tracking-tight">Choose a new password</h1></Card.Title>
      <Card.Description>This logs you out on every device.</Card.Description>
    </Card.Header>
    <Card.Content>
      <form onsubmit={submit} class="flex flex-col gap-5">
        <Field.Field data-invalid={!!errors.password}>
          <Field.Label for="reset-password">New password</Field.Label>
          <Input
            id="reset-password"
            type="password"
            bind:value={password}
            required
            minlength={8}
            autocomplete="new-password"
            aria-invalid={!!errors.password}
          />
          {#if errors.password}<Field.Error>{errors.password}</Field.Error>
          {:else}<Field.Description>At least 8 characters, with a letter and a number.</Field.Description>{/if}
        </Field.Field>
        {#if error}
          <p class="text-sm text-destructive" role="alert" transition:reveal>
            {error}. <a href="/forgot-password" class="font-medium underline">Request a new link</a>
          </p>
        {/if}
        <Button class="w-full" size="lg" type="submit" disabled={busy}>
          {#if busy}<Spinner />{/if}{busy ? "Saving…" : "Change password"}
        </Button>
      </form>
    </Card.Content>
  {/if}
</Card.Root>
