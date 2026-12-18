<!-- Create or edit a job. Without `job` it POSTs a new one; with `job` it PUTs (replacing every field, skills too). -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { api, fieldErrors } from "../../api/client.ts";
  import type { Job, Skill } from "../../types/api.ts";
  import { jobTypeLabel, workModeLabel } from "../../utils/format.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import * as NativeSelect from "#lib/components/ui/native-select/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import { Textarea } from "#lib/components/ui/textarea/index.js";
  import SkillPicker from "#lib/components/common/SkillPicker.svelte";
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

<Card.Root>
  <Card.Content>
    <form onsubmit={save} class="flex flex-col gap-6" novalidate>
      <div class="grid gap-5 sm:grid-cols-2">
        <Field.Field data-invalid={!!errors.title}>
          <Field.Label for="job-title">Job title</Field.Label>
          <Input id="job-title" name="title" value={job?.title ?? ""} maxlength={150} required aria-invalid={!!errors.title} />
          {#if errors.title}<Field.Error>{errors.title}</Field.Error>{/if}
        </Field.Field>
        <Field.Field data-invalid={!!errors.company}>
          <Field.Label for="job-company">Company</Field.Label>
          <Input id="job-company" name="company" value={job?.company ?? company ?? ""} maxlength={150} required aria-invalid={!!errors.company} />
          {#if errors.company}<Field.Error>{errors.company}</Field.Error>{/if}
        </Field.Field>
        <Field.Field data-invalid={!!errors.type}>
          <Field.Label for="job-type">Type</Field.Label>
          <NativeSelect.Root id="job-type" name="type" value={job?.type ?? "FULL_TIME"} class="w-full">
            {#each Object.entries(jobTypeLabel) as [value, label] (value)}<NativeSelect.Option {value}>{label}</NativeSelect.Option>{/each}
          </NativeSelect.Root>
          {#if errors.type}<Field.Error>{errors.type}</Field.Error>{/if}
        </Field.Field>
        <Field.Field data-invalid={!!errors.workMode}>
          <Field.Label for="job-mode">Work mode</Field.Label>
          <NativeSelect.Root id="job-mode" name="workMode" value={job?.workMode ?? "ONSITE"} class="w-full">
            {#each Object.entries(workModeLabel) as [value, label] (value)}<NativeSelect.Option {value}>{label}</NativeSelect.Option>{/each}
          </NativeSelect.Root>
          {#if errors.workMode}<Field.Error>{errors.workMode}</Field.Error>{/if}
        </Field.Field>
        <Field.Field data-invalid={!!errors.location}>
          <Field.Label for="job-location">Location</Field.Label>
          <Input id="job-location" name="location" value={job?.location ?? ""} maxlength={150} aria-invalid={!!errors.location} />
          {#if errors.location}<Field.Error>{errors.location}</Field.Error>
          {:else}<Field.Description>Optional, e.g. Surabaya</Field.Description>{/if}
        </Field.Field>
        <Field.Field data-invalid={!!errors.deadline}>
          <Field.Label for="job-deadline">Apply before</Field.Label>
          <Input
            id="job-deadline"
            type="date"
            name="deadline"
            value={job?.deadline ?? ""}
            min={job ? undefined : today}
            aria-invalid={!!errors.deadline}
          />
          {#if errors.deadline}<Field.Error>{errors.deadline}</Field.Error>
          {:else}<Field.Description>Optional; leave empty for open until filled</Field.Description>{/if}
        </Field.Field>
      </div>

      <Field.Field data-invalid={!!errors.description}>
        <Field.Label for="job-description">Description</Field.Label>
        <Textarea
          id="job-description"
          name="description"
          value={job?.description ?? ""}
          class="min-h-40"
          maxlength={5000}
          required
          aria-invalid={!!errors.description}
        />
        {#if errors.description}<Field.Error>{errors.description}</Field.Error>
        {:else}<Field.Description>What the role does and who the person works with. Up to 5000 characters.</Field.Description>{/if}
      </Field.Field>

      <Field.Field data-invalid={!!errors.requirements}>
        <Field.Label for="job-requirements">Requirements</Field.Label>
        <Textarea
          id="job-requirements"
          name="requirements"
          value={job?.requirements ?? ""}
          class="min-h-28"
          maxlength={5000}
          aria-invalid={!!errors.requirements}
        />
        {#if errors.requirements}<Field.Error>{errors.requirements}</Field.Error>
        {:else}<Field.Description>Optional: experience, education or documents you ask for.</Field.Description>{/if}
      </Field.Field>

      <SkillPicker {skills} selected={job?.skills} error={errors.skillIds} />

      {#if job}
        <Field.Field>
          <Field.Label for="job-status">Status</Field.Label>
          <NativeSelect.Root id="job-status" name="status" value={job.status} class="w-full sm:w-60">
            <NativeSelect.Option value="OPEN">Open, accepting applications</NativeSelect.Option>
            <NativeSelect.Option value="CLOSED">Closed</NativeSelect.Option>
          </NativeSelect.Root>
        </Field.Field>
      {/if}

      {#if message}<p class="text-sm text-destructive" role="alert" transition:reveal>{message}</p>{/if}
      <div class="flex gap-3 border-t pt-5">
        <Button size="lg" type="submit" disabled={busy}>
          {#if busy}<Spinner />{/if}{busy ? "Saving…" : job ? "Save changes" : "Publish job"}
        </Button>
        <Button size="lg" variant="outline" href="/my-jobs">Cancel</Button>
      </div>
    </form>
  </Card.Content>
</Card.Root>
