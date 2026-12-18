<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { fieldErrors } from "#lib/api/client.ts";
  import Button from "#lib/components/ui/Button.svelte";
  import Field from "#lib/components/ui/Field.svelte";
  import { cardClass, inputClass } from "#lib/components/ui/styles.ts";
  import { register } from "#lib/state/auth.svelte.ts";
  import { reveal } from "#lib/utils/motion.ts";

  type Role = "APPLICANT" | "ALUMNI";
  const roles: [Role, string][] = [
    ["APPLICANT", "Job seeker"],
    ["ALUMNI", "Alumni"],
  ];

  // /register?role=ALUMNI preselects the alumni tab.
  let form = $state({
    name: "",
    email: "",
    password: "",
    role: (page.url.searchParams.get("role") === "ALUMNI" ? "ALUMNI" : "APPLICANT") as Role,
  });
  let errors = $state<Record<string, string>>({});
  let error = $state("");
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    error = "";
    errors = {};
    try {
      await register(form);
      // New alumni must upload proof before they can post jobs.
      goto(form.role === "ALUMNI" ? "/verification" : "/dashboard");
    } catch (err) {
      errors = fieldErrors(err);
      error = Object.keys(errors).length ? "" : err instanceof Error ? err.message : "Sign up failed";
    } finally {
      busy = false;
    }
  }
</script>

<svelte:head><title>Sign up · TCancy</title></svelte:head>

<div class="{cardClass} p-8">
  <h1 class="text-2xl font-medium tracking-tight">Create your account</h1>
  <p class="mt-1 mb-6 text-sm text-muted">Free for HMTC ITS students and alumni.</p>

  <div class="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-surface p-1" role="radiogroup" aria-label="Account type">
    {#each roles as [value, text] (value)}
      <label
        class="cursor-pointer rounded-lg py-2 text-center text-sm font-medium transition
          has-checked:bg-white has-checked:text-brand has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-brand
          {form.role === value ? '' : 'text-muted hover:text-ink'}"
      >
        <input type="radio" class="sr-only" bind:group={form.role} {value} />
        {text}
      </label>
    {/each}
  </div>

  <form onsubmit={submit} class="space-y-4">
    <Field label="Full name" error={errors.name}>
      <input class={inputClass} bind:value={form.name} required maxlength="100" autocomplete="name" />
    </Field>
    <Field label="Email" error={errors.email}>
      <input class={inputClass} type="email" bind:value={form.email} required autocomplete="email" />
    </Field>
    <Field label="Password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
      <input class={inputClass} type="password" bind:value={form.password} required minlength="8" autocomplete="new-password" />
    </Field>
    {#if form.role === "ALUMNI"}
      <p class="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand">
        Next you upload proof of graduation. You can post jobs once an admin approves it.
      </p>
    {/if}
    {#if error}<p class="text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}
    <Button type="submit" block disabled={busy}>{busy ? "Creating…" : "Create account"}</Button>
  </form>
  <p class="mt-6 text-center text-sm text-muted">
    Have an account? <a href="/login" class="font-medium text-brand hover:underline">Log in</a>
  </p>
</div>
