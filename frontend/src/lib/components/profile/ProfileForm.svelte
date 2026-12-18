<!-- The fields depend on the role: applicants fill in what helps them get matched, alumni where they work. -->
<script lang="ts">
  import { api, fieldErrors } from "../../api/client.ts";
  import { auth } from "../../state/auth.svelte.ts";
  import type { Profile, Skill } from "../../types/api.ts";
  import { jobTypeLabel } from "../../utils/format.ts";
  import Button from "../ui/Button.svelte";
  import Field from "../ui/Field.svelte";
  import SkillPicker from "../ui/SkillPicker.svelte";
  import { cardClass, inputClass } from "../ui/styles.ts";
  import { reveal } from "../../utils/motion.ts";

  let { profile, skills }: { profile: Profile; skills: Skill[] } = $props();

  const isApplicant = $derived(auth.user?.role === "APPLICANT");
  let errors = $state<Record<string, string>>({});
  let error = $state("");
  let saved = $state(false);
  let busy = $state(false);

  async function save(e: SubmitEvent) {
    e.preventDefault();
    const f = new FormData(e.currentTarget as HTMLFormElement);
    const text = (k: string) => String(f.get(k) ?? "").trim() || null;
    const common = { name: text("name") ?? "", classYear: text("classYear") ? Number(text("classYear")) : null };
    const body = isApplicant
      ? {
          ...common,
          phone: text("phone"),
          preferredType: text("preferredType"),
          preferredLocation: text("preferredLocation"),
          skillIds: f.getAll("skillIds").map(Number),
        }
      : { ...common, company: text("company") };
    busy = true;
    errors = {};
    error = "";
    saved = false;
    try {
      const res = await api<{ profile: Profile }>("/me/profile", { method: "PUT", body });
      if (auth.user) auth.user.name = res.profile.name; // shown in the header
      saved = true;
    } catch (err) {
      errors = fieldErrors(err);
      error = Object.keys(errors).length ? "Check the highlighted fields." : err instanceof Error ? err.message : "Could not save.";
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={save} oninput={() => (saved = false)} class="{cardClass} space-y-5 p-6 sm:p-8" novalidate>
  <div class="grid gap-5 sm:grid-cols-2">
    <Field label="Full name" error={errors.name}>
      <input class={inputClass} name="name" value={profile.name} maxlength="100" required autocomplete="name" />
    </Field>
    <Field label="Class year" hint="The year you started at ITS" error={errors.classYear}>
      <input class={inputClass} type="number" name="classYear" value={profile.classYear} min="1980" max={new Date().getFullYear()} />
    </Field>
    {#if isApplicant}
      <Field label="Phone" hint="Only owners of jobs you apply to can see it" error={errors.phone}>
        <input class={inputClass} type="tel" name="phone" value={profile.phone} maxlength="20" autocomplete="tel" />
      </Field>
      <Field label="Preferred job type" error={errors.preferredType}>
        <select class={inputClass} name="preferredType" value={profile.preferredType ?? ""}>
          <option value="">Any type</option>
          {#each Object.entries(jobTypeLabel) as [value, label] (value)}<option {value}>{label}</option>{/each}
        </select>
      </Field>
      <Field label="Preferred location" hint="e.g. Surabaya" error={errors.preferredLocation}>
        <input class={inputClass} name="preferredLocation" value={profile.preferredLocation} maxlength="150" />
      </Field>
    {:else}
      <Field label="Company" hint="Filled in for you when you post a job" error={errors.company}>
        <input class={inputClass} name="company" value={profile.company} maxlength="150" autocomplete="organization" />
      </Field>
    {/if}
  </div>

  {#if isApplicant}<SkillPicker {skills} selected={profile.skills} error={errors.skillIds} />{/if}

  <div class="flex flex-wrap items-center gap-4 border-t border-line pt-5">
    <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save profile"}</Button>
    {#if error}<p class="text-sm text-red-600" role="alert" transition:reveal>{error}</p>{/if}
    {#if saved}<p class="text-sm text-emerald-700" role="status" transition:reveal>Profile saved.</p>{/if}
  </div>
</form>
