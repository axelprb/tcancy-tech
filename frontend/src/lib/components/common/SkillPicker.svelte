<!-- Checkbox chips. Inside a form, read the choice with formData.getAll("skillIds"). -->
<script lang="ts">
  import type { Skill } from "../../types/api.ts";

  let { skills, selected = [], error }: { skills: Skill[]; selected?: Skill[]; error?: string } = $props();
  const chosen = $derived(new Set(selected.map((s) => s.id)));
</script>

<fieldset>
  <legend class="text-sm font-medium">Skills <span class="font-normal text-muted-foreground">(up to 20)</span></legend>
  <div class="mt-2 flex flex-wrap gap-1.5">
    {#each skills as skill (skill.id)}
      <label class="cursor-pointer">
        <input type="checkbox" name="skillIds" value={skill.id} checked={chosen.has(skill.id)} class="peer sr-only" />
        <span
          class="block rounded-full border border-line px-3 py-1.5 text-sm transition hover:border-brand
            peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-brand"
        >
          {skill.name}
        </span>
      </label>
    {/each}
  </div>
  {#if error}<p class="mt-1 text-xs text-red-600">{error}</p>{/if}
</fieldset>
