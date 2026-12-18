<!-- Create or edit a job. Without `job` it POSTs a new one; with `job` it PUTs (replacing every field, skills too). -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { api, fieldErrors } from "../../api/client.ts";
  import type { Job, Skill } from "../../types/api.ts";
  import { jobTypeLabel, workModeLabel } from "../../utils/format.ts";
  import Button from "../ui/Button.svelte";
  import Field from "../ui/Field.svelte";
  import SkillPicker from "../ui/SkillPicker.svelte";
  import { cardClass, inputClass } from "../ui/styles.ts";
  import { reveal } from "../../utils/motion.ts";

  // `company` prefills a new job from the owner's profile.
  let { skills, job, company }: { skills: Skill[]; job?: Job; company?: string | null } = $props();

  const today = new Date().toISOString().slice(0, 10);
  let errors = $state<Record<string, string>>({});
  let message = $state("");
  let busy = $state(false);

  async function save(e: SubmitEvent) {
    e.preventDefault();
    const f = new FormData(e.currentTarget as HTMLFormElement);
    const text = (k: string) => String(f.get(k) ?? "").trim();
    const body = {
      title: text("title"),
      company: text("company"),
      type: text("type"),
      workMode: text("workMode"),
      location: text("location") || null,
      description: text("description"),
      requirements: text("requirements") || null,
      deadline: text("deadline") || null,
      status: text("status") || "OPEN",
      skillIds: f.getAll("skillIds").map(Number),
    };
    busy = true;
    errors = {};
    message = "";
    try {
      await api(job ? `/jobs/${job.id}` : "/jobs", { method: job ? "PUT" : "POST", body });
      await goto("/my-jobs");
    } catch (err) {
      errors = fieldErrors(err);
      message = Object.keys(errors).length ? "Check the highlighted fields." : err instanceof Error ? err.message : "Could not save.";
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={save} class="{cardClass} space-y-5 p-6 sm:p-8" novalidate>
  <div class="grid gap-5 sm:grid-cols-2">
    <Field label="Job title" error={errors.title}>
      <input class={inputClass} name="title" value={job?.title ?? ""} maxlength="150" required />
    </Field>
    <Field label="Company" error={errors.company}>
      <input class={inputClass} name="company" value={job?.company ?? company ?? ""} maxlength="150" required />
    </Field>
    <Field label="Type" error={errors.type}>
      <select class={inputClass} name="type" value={job?.type ?? "FULL_TIME"}>
        {#each Object.entries(jobTypeLabel) as [value, label] (value)}<option {value}>{label}</option>{/each}
      </select>
    </Field>
    <Field label="Work mode" error={errors.workMode}>
      <select class={inputClass} name="workMode" value={job?.workMode ?? "ONSITE"}>
        {#each Object.entries(workModeLabel) as [value, label] (value)}<option {value}>{label}</option>{/each}
      </select>
    </Field>
    <Field label="Location" hint="Optional, e.g. Surabaya" error={errors.location}>
      <input class={inputClass} name="location" value={job?.location ?? ""} maxlength="150" />
    </Field>
    <Field label="Apply before" hint="Optional; leave empty for open until filled" error={errors.deadline}>
      <input class={inputClass} type="date" name="deadline" value={job?.deadline ?? ""} min={job ? undefined : today} />
    </Field>
  </div>

  <Field label="Description" hint="What the role does and who the person works with. Up to 5000 characters." error={errors.description}>
    <textarea class={inputClass} name="description" rows="8" maxlength="5000" required>{job?.description ?? ""}</textarea>
  </Field>

  <Field label="Requirements" hint="Optional: experience, education or documents you ask for." error={errors.requirements}>
    <textarea class={inputClass} name="requirements" rows="5" maxlength="5000">{job?.requirements ?? ""}</textarea>
  </Field>

  <SkillPicker {skills} selected={job?.skills} error={errors.skillIds} />

  {#if job}
    <Field label="Status">
      <select class="{inputClass} sm:w-60" name="status" value={job.status}>
        <option value="OPEN">Open, accepting applications</option>
        <option value="CLOSED">Closed</option>
      </select>
    </Field>
  {/if}

  {#if message}<p class="text-sm text-red-600" role="alert" transition:reveal>{message}</p>{/if}
  <div class="flex gap-3 border-t border-line pt-5">
    <Button type="submit" disabled={busy}>{busy ? "Saving…" : job ? "Save changes" : "Publish job"}</Button>
    <Button variant="secondary" href="/my-jobs">Cancel</Button>
  </div>
</form>
