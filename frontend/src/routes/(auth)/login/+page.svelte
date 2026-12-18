<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { homeFor } from "#lib/auth/guard.ts";
  import Button from "#lib/components/ui/Button.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import { cardClass, inputClass } from "#lib/components/ui/styles.ts";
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

<div class="{cardClass} p-8">
  <h1 class="text-2xl font-medium tracking-tight">Welcome back</h1>
  <p class="mt-1 mb-6 text-sm text-muted">Log in to apply, post jobs or review applicants.</p>
  <form onsubmit={submit} class="space-y-4">
    <Field label="Email">
      <input class={inputClass} type="email" bind:value={email} required autocomplete="email" />
    </Field>
    <Field label="Password">
      <input class={inputClass} type="password" bind:value={password} required autocomplete="current-password" />
    </Field>
    <a href="/forgot-password" class="block w-fit text-sm font-medium text-brand hover:underline">Forgot password?</a>
    {#if error}<p class="text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}
    <Button type="submit" block disabled={busy}>{busy ? "Logging in…" : "Log in"}</Button>
  </form>
  <p class="mt-6 text-center text-sm text-muted">
    No account yet? <a href="/register" class="font-medium text-brand hover:underline">Sign up</a>
  </p>
</div>
