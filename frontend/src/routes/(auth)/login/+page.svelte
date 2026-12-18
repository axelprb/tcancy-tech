<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { homeFor } from "#lib/auth/guard.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import { auth, login } from "#lib/state/auth.svelte.ts";
  import { reveal } from "#lib/utils/motion.ts";

  let email = $state("");
  let password = $state("");
  let error = $state("");
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    error = "";
    try {
      await login(email, password);
      // Only same-site paths, so ?redirect= can't send users to another website.
      const target = page.url.searchParams.get("redirect");
      goto(target?.startsWith("/") && !target.startsWith("//") ? target : homeFor(auth.user!.role));
    } catch (err) {
      error = err instanceof Error ? err.message : "Login failed";
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head><title>Log in · TCancy</title></svelte:head>

<Card.Root>
  <Card.Header>
    <Card.Title><h1 class="text-2xl font-medium tracking-tight">Welcome back</h1></Card.Title>
    <Card.Description>Log in to apply, post jobs or review applicants.</Card.Description>
  </Card.Header>
  <Card.Content>
    <form onsubmit={submit} class="flex flex-col gap-5">
      <Field.Field>
        <Field.Label for="login-email">Email</Field.Label>
        <Input id="login-email" type="email" bind:value={email} required autocomplete="email" />
      </Field.Field>
      <Field.Field>
        <Field.Label for="login-password">Password</Field.Label>
        <Input id="login-password" type="password" bind:value={password} required autocomplete="current-password" />
      </Field.Field>
      <a href="/forgot-password" class="w-fit text-sm font-medium text-brand hover:underline">Forgot password?</a>
      {#if error}<p class="text-sm text-destructive" role="alert" transition:reveal>{error}</p>{/if}
      <Button class="w-full" size="lg" type="submit" disabled={busy}>
        {#if busy}<Spinner />{/if}{busy ? "Logging in…" : "Log in"}
      </Button>
    </form>
  </Card.Content>
  <Card.Footer class="justify-center text-sm text-muted-foreground">
    <p>No account yet? <a href="/register" class="font-medium text-brand hover:underline">Sign up</a></p>
  </Card.Footer>
</Card.Root>
