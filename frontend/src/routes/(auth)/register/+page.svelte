<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { fieldErrors } from "#lib/api/client.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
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

<Card.Root>
  <Card.Header>
    <Card.Title><h1 class="text-2xl font-medium tracking-tight">Create your account</h1></Card.Title>
    <Card.Description>Free for HMTC ITS students and alumni.</Card.Description>
  </Card.Header>
  <Card.Content class="flex flex-col gap-6">
    <div class="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1" role="radiogroup" aria-label="Account type">
      {#each roles as [value, text] (value)}
        <label
          class="cursor-pointer rounded-lg py-2 text-center text-sm font-medium transition
            has-checked:bg-white has-checked:text-brand has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-brand
            {form.role === value ? '' : 'text-muted-foreground hover:text-ink'}"
        >
          <input type="radio" class="sr-only" bind:group={form.role} {value} />
          {text}
        </label>
      {/each}
    </div>

    <form onsubmit={submit} class="flex flex-col gap-5">
      <Field.Field data-invalid={!!errors.name}>
        <Field.Label for="register-name">Full name</Field.Label>
        <Input id="register-name" bind:value={form.name} required maxlength={100} autocomplete="name" aria-invalid={!!errors.name} />
        {#if errors.name}<Field.Error>{errors.name}</Field.Error>{/if}
      </Field.Field>
      <Field.Field data-invalid={!!errors.email}>
        <Field.Label for="register-email">Email</Field.Label>
        <Input id="register-email" type="email" bind:value={form.email} required autocomplete="email" aria-invalid={!!errors.email} />
        {#if errors.email}<Field.Error>{errors.email}</Field.Error>{/if}
      </Field.Field>
      <Field.Field data-invalid={!!errors.password}>
        <Field.Label for="register-password">Password</Field.Label>
        <Input
          id="register-password"
          type="password"
          bind:value={form.password}
          required
          minlength={8}
          autocomplete="new-password"
          aria-invalid={!!errors.password}
        />
        {#if errors.password}<Field.Error>{errors.password}</Field.Error>
        {:else}<Field.Description>At least 8 characters, with a letter and a number.</Field.Description>{/if}
      </Field.Field>
      {#if form.role === "ALUMNI"}
        <p class="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand" transition:reveal>
          Next you upload proof of graduation. You can post jobs once an admin approves it.
        </p>
      {/if}
      {#if error}<p class="text-sm text-destructive" role="alert" transition:reveal>{error}</p>{/if}
      <Button class="w-full" size="lg" type="submit" disabled={busy}>
        {#if busy}<Spinner />{/if}{busy ? "Creating…" : "Create account"}
      </Button>
    </form>
  </Card.Content>
  <Card.Footer class="justify-center text-sm text-muted-foreground">
    <p>Have an account? <a href="/login" class="font-medium text-brand hover:underline">Log in</a></p>
  </Card.Footer>
</Card.Root>
