<!-- Search + filters. Submitting writes them to the URL; the page's load() re-runs and fetches. -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import type { Skill } from "../../types/api.ts";
  import { jobTypeLabel, workModeLabel } from "../../utils/format.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Input } from "#lib/components/ui/input/index.js";
  import * as NativeSelect from "#lib/components/ui/native-select/index.js";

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
  <Card.Root size="sm">
    <Card.Content>
      <form onsubmit={search} class="flex flex-col gap-4">
        <Field.Field>
          <Field.Label for="filter-q">Keyword</Field.Label>
          <Input id="filter-q" name="q" value={params.get("q") ?? ""} placeholder="Title, company, keyword" />
        </Field.Field>
        <Field.Field>
          <Field.Label for="filter-type">Type</Field.Label>
          <NativeSelect.Root id="filter-type" name="type" value={params.get("type") ?? ""} class="w-full">
            <NativeSelect.Option value="">Any</NativeSelect.Option>
            {#each Object.entries(jobTypeLabel) as [value, text] (value)}<NativeSelect.Option {value}>{text}</NativeSelect.Option>{/each}
          </NativeSelect.Root>
        </Field.Field>
        <Field.Field>
          <Field.Label for="filter-mode">Work mode</Field.Label>
          <NativeSelect.Root id="filter-mode" name="workMode" value={params.get("workMode") ?? ""} class="w-full">
            <NativeSelect.Option value="">Any</NativeSelect.Option>
            {#each Object.entries(workModeLabel) as [value, text] (value)}<NativeSelect.Option {value}>{text}</NativeSelect.Option>{/each}
          </NativeSelect.Root>
        </Field.Field>
        <Field.Field>
          <Field.Label for="filter-location">Location</Field.Label>
          <Input id="filter-location" name="location" value={params.get("location") ?? ""} placeholder="e.g. Surabaya" />
        </Field.Field>
        <Field.Field>
          <Field.Label for="filter-status">Status</Field.Label>
          <NativeSelect.Root id="filter-status" name="status" value={params.get("status") ?? "OPEN"} class="w-full">
            <NativeSelect.Option value="OPEN">Open</NativeSelect.Option>
            <NativeSelect.Option value="CLOSED">Closed</NativeSelect.Option>
          </NativeSelect.Root>
        </Field.Field>
    <fieldset>
      <legend class="text-sm font-medium">Skills <span class="font-normal text-muted-foreground">(must have all)</span></legend>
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
      <Button size="lg" type="submit" class="flex-1">Search</Button>
      <Button size="lg" variant="outline" href="/jobs">Reset</Button>
    </div>
      </form>
    </Card.Content>
  </Card.Root>
{/key}
