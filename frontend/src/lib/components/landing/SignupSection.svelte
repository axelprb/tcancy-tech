<!-- Sign-up form with a job seeker / alumni switch; it calls the real API (POST /auth/register, then login). -->
<script lang="ts">
  import { fieldErrors } from "../../api/client.ts";
  import { register } from "../../state/auth.svelte.ts";

  type Role = "APPLICANT" | "ALUMNI";
  const roles: { value: Role; label: string; line: string }[] = [
    { value: "APPLICANT", label: "Job seeker", line: "Apply to any open job straight after signing up." },
    { value: "ALUMNI", label: "Alumni", line: "Upload proof of graduation next; you can post jobs once an admin approves it." },
  ];

  let role = $state<Role>("APPLICANT");
  let form = $state({ name: "", email: "", password: "" });
  let errors = $state<Record<string, string>>({});
  let status = $state("");
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    errors = {};
    status = "Creating your account";
    try {
      await register({ ...form, role });
      // The app pages use their own styles, so open them as a fresh page.
      location.href = role === "ALUMNI" ? "/verification" : "/jobs";
    } catch (err) {
      errors = fieldErrors(err);
      const n = Object.keys(errors).length;
      status = n ? `${n} field${n > 1 ? "s" : ""} to fix.` : err instanceof Error ? err.message : "Sign up failed.";
    } finally {
      busy = false;
    }
  }
</script>

<section class="section" id="signup" style="--hm: 2" aria-labelledby="signup-h">
  <div class="wrap">
    <div class="grid grid--top">
      <div class="span-5 stack-4">
        <h2 id="signup-h">Create your account. <span class="muted">It is free for students and alumni.</span></h2>
        <p class="t-lead">{roles.find((r) => r.value === role)?.line}</p>
        <!-- What the next screen looks like for the chosen account type. -->
        <div class="panel next" role="img" aria-label={role === "ALUMNI" ? "The proof of graduation upload" : "A job card with its Apply button"}>
          {#if role === "ALUMNI"}
            <div class="mini"><b>Upload proof of graduation</b><span class="drop"><span class="pdf">PDF</span>ijazah.pdf · 380 KB</span><span class="state">Waiting for admin review</span></div>
          {:else}
            <div class="mini"><b>Backend Engineer</b><span class="muted">Nusantara Pay · Jakarta · Hybrid</span><span class="apply">Apply with your CV</span></div>
          {/if}
        </div>
        <p class="muted">Have an account already? <a class="link" href="/login" data-sveltekit-reload>Log in</a></p>
      </div>
      <div class="card span-6 start-7 signup">
        <div class="tabs" role="tablist" aria-label="Account type">
          {#each roles as r (r.value)}
            <button
              class="tab"
              type="button"
              role="tab"
              aria-selected={role === r.value}
              onclick={() => (role = r.value)}>{r.label}</button
            >
          {/each}
        </div>
        <form onsubmit={submit} novalidate>
          <div class="field">
            <label for="su-name">Full name</label>
            <input id="su-name" bind:value={form.name} autocomplete="name" required aria-invalid={!!errors.name} aria-describedby="su-name-err" />
            {#if errors.name}<p class="field__error" id="su-name-err">{errors.name}</p>{/if}
          </div>
          <div class="field">
            <label for="su-email">Email</label>
            <input id="su-email" type="email" bind:value={form.email} autocomplete="email" inputmode="email" required aria-invalid={!!errors.email} aria-describedby="su-email-err" />
            {#if errors.email}<p class="field__error" id="su-email-err">{errors.email}</p>{/if}
          </div>
          <div class="field">
            <label for="su-pass">Password</label>
            <input id="su-pass" type="password" bind:value={form.password} autocomplete="new-password" required aria-invalid={!!errors.password} aria-describedby="su-pass-err" />
            <p class="field__error" id="su-pass-err" class:hint={!errors.password}>{errors.password ?? "At least 8 characters, with a letter and a number."}</p>
          </div>
          <div class="btn-row">
            <button class="btn btn--secondary" type="submit" disabled={busy}>Create account</button>
          </div>
          <p class="form__status" role="status">{status}</p>
        </form>
      </div>
    </div>
  </div>
</section>

<style>
  .signup { display: grid; gap: var(--s-5); }
  form { display: grid; gap: var(--s-4); }
  .hint { color: var(--muted); font-weight: 400; }
  .next { --p-h: 200px; height: var(--p-h); display: grid; place-items: center; padding: var(--s-5); }
  .mini { width: min(100%, 320px); background: #fff; border-radius: 14px; padding: var(--s-5); display: grid; gap: var(--s-2); box-shadow: 0 16px 40px -24px color-mix(in srgb, var(--ink) 40%, transparent); }
  .mini b { font-weight: 500; }
  .drop { display: flex; align-items: center; gap: 8px; border: 1px dashed color-mix(in srgb, var(--ink) 25%, transparent); border-radius: 10px; padding: 10px 12px; font-size: 14px; }
  .pdf { font: 500 11px/1 var(--font-mono); color: #fff; background: #d93a2b; border-radius: 4px; padding: 4px 5px; }
  .state { color: var(--action); font-size: 14px; font-weight: 500; }
  .apply { margin-top: 6px; height: 36px; border-radius: 8px; display: grid; place-items: center; background: var(--action); color: #fff; font-weight: 500; font-size: 14px; }
</style>
