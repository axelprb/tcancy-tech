<!-- The fields depend on the role: applicants fill in what helps them get matched, alumni where they work. -->
<script lang="ts">
  import { api, fieldErrors } from "../../api/client.ts";
  import { auth } from "../../state/auth.svelte.ts";
  import type { Profile, Skill } from "../../types/api.ts";
  import { jobTypeLabel } from "../../utils/format.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import * as NativeSelect from "#lib/components/ui/native-select/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import { toast } from "svelte-sonner";
  import SkillPicker from "#lib/components/common/SkillPicker.svelte";
  import { reveal } from "../../utils/motion.ts";

  let { profile, skills }: { profile: Profile; skills: Skill[] } = $props();

  const isApplicant = $derived(auth.user?.role === "APPLICANT");
  let errors = $state<Record<string, string>>({});
  let error = $state("");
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
    try {
      const res = await api<{ profile: Profile }>("/me/profile", { method: "PUT", body });
      if (auth.user) auth.user.name = res.profile.name; // shown in the header
      toast.success("Profile saved");
    } catch (err) {
      errors = fieldErrors(err);
      error = Object.keys(errors).length ? "Check the highlighted fields." : err instanceof Error ? err.message : "Could not save.";
    } finally {
      busy = false;
    }
  }
</script>

<Card.Root>
  <Card.Content>
    <form onsubmit={save} class="flex flex-col gap-6" novalidate>
      <div class="grid gap-5 sm:grid-cols-2">
        <Field.Field data-invalid={!!errors.name}>
          <Field.Label for="profile-name">Full name</Field.Label>
          <Input id="profile-name" name="name" value={profile.name} maxlength={100} required autocomplete="name" aria-invalid={!!errors.name} />
          {#if errors.name}<Field.Error>{errors.name}</Field.Error>{/if}
        </Field.Field>
        <Field.Field data-invalid={!!errors.classYear}>
          <Field.Label for="profile-class-year">Class year</Field.Label>
          <Input
            id="profile-class-year"
            type="number"
            name="classYear"
            value={profile.classYear}
            min={1980}
            max={new Date().getFullYear()}
            aria-invalid={!!errors.classYear}
          />
          {#if errors.classYear}<Field.Error>{errors.classYear}</Field.Error>
          {:else}<Field.Description>The year you started at ITS</Field.Description>{/if}
        </Field.Field>
        {#if isApplicant}
          <Field.Field data-invalid={!!errors.phone}>
            <Field.Label for="profile-phone">Phone</Field.Label>
            <Input id="profile-phone" type="tel" name="phone" value={profile.phone} maxlength={20} autocomplete="tel" aria-invalid={!!errors.phone} />
            {#if errors.phone}<Field.Error>{errors.phone}</Field.Error>
            {:else}<Field.Description>Only owners of jobs you apply to can see it</Field.Description>{/if}
          </Field.Field>
          <Field.Field data-invalid={!!errors.preferredType}>
            <Field.Label for="profile-type">Preferred job type</Field.Label>
            <NativeSelect.Root id="profile-type" name="preferredType" value={profile.preferredType ?? ""} class="w-full">
              <NativeSelect.Option value="">Any type</NativeSelect.Option>
              {#each Object.entries(jobTypeLabel) as [value, label] (value)}<NativeSelect.Option {value}>{label}</NativeSelect.Option>{/each}
            </NativeSelect.Root>
            {#if errors.preferredType}<Field.Error>{errors.preferredType}</Field.Error>{/if}
          </Field.Field>
          <Field.Field data-invalid={!!errors.preferredLocation}>
            <Field.Label for="profile-location">Preferred location</Field.Label>
            <Input id="profile-location" name="preferredLocation" value={profile.preferredLocation} maxlength={150} aria-invalid={!!errors.preferredLocation} />
            {#if errors.preferredLocation}<Field.Error>{errors.preferredLocation}</Field.Error>
            {:else}<Field.Description>e.g. Surabaya</Field.Description>{/if}
          </Field.Field>
        {:else}
          <Field.Field data-invalid={!!errors.company}>
            <Field.Label for="profile-company">Company</Field.Label>
            <Input id="profile-company" name="company" value={profile.company} maxlength={150} autocomplete="organization" aria-invalid={!!errors.company} />
            {#if errors.company}<Field.Error>{errors.company}</Field.Error>
            {:else}<Field.Description>Filled in for you when you post a job</Field.Description>{/if}
          </Field.Field>
        {/if}
      </div>

      {#if isApplicant}<SkillPicker {skills} selected={profile.skills} error={errors.skillIds} />{/if}

      <div class="flex flex-wrap items-center gap-4 border-t pt-5">
        <Button size="lg" type="submit" disabled={busy}>{#if busy}<Spinner />{/if}{busy ? "Saving…" : "Save profile"}</Button>
        {#if error}<p class="text-sm text-destructive" role="alert" transition:reveal>{error}</p>{/if}
      </div>
    </form>
  </Card.Content>
</Card.Root>
