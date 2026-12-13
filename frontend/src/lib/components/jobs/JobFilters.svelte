<!-- Search + filters. Submitting writes them to the URL; the page's load() re-runs and fetches. -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import type { Skill } from "../../types/api.ts";
  import { jobTypeLabel, workModeLabel } from "../../utils/format.ts";
  import Button from "../ui/Button.svelte";
  import Field from "../ui/Field.svelte";
  import { cardClass, inputClass } from "../ui/styles.ts";

  let { skills }: { skills: Skill[] } = $props();

  const params = $derived(page.url.searchParams);
  const selectedSkills = $derived(params.get("skills")?.split(",") ?? []);

  // Drop empty fields (the backend rejects e.g. type="") and join skill checkboxes into skills=1,4,7.
  function search(e: SubmitEvent) {
    e.preventDefault();
    const form = new FormData(e.currentTarget as HTMLFormElement);
    const query = new URLSearchParams();
    for (const key of ["q", "type", "workMode", "location", "status"]) {
      const value = String(form.get(key) ?? "").trim();
      if (value) query.set(key, value);
    }
    const ids = form.getAll("skills").join(",");
    if (ids) query.set("skills", ids);
    goto(`?${query}`);
  }
</script>

<!-- {#key} resets the inputs when the URL changes (back button, Reset). -->
{#key page.url.search}
  <form onsubmit={search} class="{cardClass} space-y-4 p-5">
    <Field label="Keyword">
      <input class={inputClass} name="q" value={params.get("q") ?? ""} placeholder="Title, company, keyword" />
    </Field>
    <Field label="Type">
      <select class={inputClass} name="type" value={params.get("type") ?? ""}>
        <option value="">Any</option>
        {#each Object.entries(jobTypeLabel) as [value, text] (value)}<option {value}>{text}</option>{/each}
      </select>
    </Field>
    <Field label="Work mode">
      <select class={inputClass} name="workMode" value={params.get("workMode") ?? ""}>
        <option value="">Any</option>
        {#each Object.entries(workModeLabel) as [value, text] (value)}<option {value}>{text}</option>{/each}
      </select>
    </Field>
    <Field label="Location">
      <input class={inputClass} name="location" value={params.get("location") ?? ""} placeholder="e.g. Surabaya" />
    </Field>
    <Field label="Status">
      <select class={inputClass} name="status" value={params.get("status") ?? "OPEN"}>
        <option value="OPEN">Open</option>
        <option value="CLOSED">Closed</option>
      </select>
    </Field>
    <fieldset>
      <legend class="text-sm font-medium">Skills <span class="font-normal text-muted">(must have all)</span></legend>
      <div class="mt-2 flex max-h-44 flex-wrap gap-1.5 overflow-y-auto">
        {#each skills as skill (skill.id)}
          <label class="cursor-pointer">
            <input
              type="checkbox"
              name="skills"
              value={skill.id}
              checked={selectedSkills.includes(String(skill.id))}
              class="peer sr-only"
            />
            <span
              class="block rounded-full border border-line px-2.5 py-1 text-xs transition hover:border-brand
                peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-brand"
            >
              {skill.name}
            </span>
          </label>
        {/each}
      </div>
    </fieldset>
    <div class="flex gap-2">
      <Button type="submit" class="flex-1">Search</Button>
      <Button variant="secondary" href="/jobs">Reset</Button>
    </div>
  </form>
{/key}
