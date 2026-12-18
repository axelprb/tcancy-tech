<script lang="ts">
  import { api } from "#lib/api/client.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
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

<Card.Root>
  {#if sent}
    <Card.Header role="status">
      <Card.Title><h1 class="text-2xl font-medium tracking-tight">Check your email</h1></Card.Title>
      <Card.Description>
        If <span class="font-medium break-all text-foreground">{email}</span> is registered, a link to choose a new password is on its way.
        It expires in 30 minutes. Check your spam folder too.
      </Card.Description>
    </Card.Header>
  {:else}
    <Card.Header>
      <Card.Title><h1 class="text-2xl font-medium tracking-tight">Forgot your password?</h1></Card.Title>
      <Card.Description>Enter your account email and we send you a link to choose a new one.</Card.Description>
    </Card.Header>
    <Card.Content>
      <form onsubmit={submit} class="flex flex-col gap-5">
        <Field.Field>
          <Field.Label for="forgot-email">Email</Field.Label>
          <Input id="forgot-email" type="email" bind:value={email} required autocomplete="email" />
        </Field.Field>
        {#if error}<p class="text-sm text-destructive" role="alert" transition:reveal>{error}</p>{/if}
        <Button class="w-full" size="lg" type="submit" disabled={busy}>
          {#if busy}<Spinner />{/if}{busy ? "Sending…" : "Send link"}
        </Button>
      </form>
    </Card.Content>
  {/if}
  <Card.Footer class="justify-center text-sm">
    <a href="/login" class="font-medium text-brand hover:underline">Back to log in</a>
  </Card.Footer>
</Card.Root>
