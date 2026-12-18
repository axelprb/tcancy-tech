<!-- One job as a linked card. Used on /jobs and on the landing page, so it avoids the kit's class names
     (grid, group, card, badge, pill, link) and headings; the whole card is one link named by the title. -->
<script lang="ts">
  import type { Job, Skill } from "../../types/api.ts";
  import { initials, jobTypeLabel, timeAgo, workModeLabel } from "../../utils/format.ts";
  import { skillIcon } from "../../utils/skill-icons.ts";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";

  // `matched`: the viewer's own skills that this job asks for; they come first and stand out.
  type Props = { job: Job; matched?: Skill[]; reload?: boolean; class?: string };
  let { job, matched = [], reload = false, class: className = "" }: Props = $props();
  const matchedIds = $derived(new Set(matched.map((s) => s.id)));
  const skills = $derived([...matched, ...job.skills.filter((s) => !matchedIds.has(s.id))]);

  // A steady colour per company, so the initials tile reads like a logo.
  const tints = ["bg-[#1a6fd1]", "bg-[#0f766e]", "bg-[#2f7d4f]", "bg-[#c2410c]", "bg-[#be185d]", "bg-[#334155]", "bg-[#0e7490]", "bg-[#a16207]"];
  const tint = $derived(tints[[...job.company].reduce((h, c) => h + c.charCodeAt(0), 0) % tints.length]);
  const modeTone = { REMOTE: "green", HYBRID: "amber", ONSITE: "neutral" } as const;
  const daysLeft = $derived(job.deadline ? Math.ceil((new Date(job.deadline).getTime() - Date.now()) / 86_400_000) : null);
</script>

<a
  href="/jobs/{job.id}"
  data-sveltekit-reload={reload || undefined}
  class="group/card relative flex h-full flex-col rounded-2xl border border-line bg-white p-5 text-ink no-underline
    shadow-[0_1px_2px_rgb(13_27_42/0.04)] transition duration-200 ease-out
    hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-[0_18px_40px_-18px_rgb(13_27_42/0.25)] {className}"
>
  <div class="flex items-start gap-3.5">
    <span class="flex size-12 shrink-0 items-center justify-center rounded-xl text-[15px] font-semibold text-white {tint}">
      {initials(job.company)}
    </span>
    <span class="min-w-0 flex-1">
      <span class="block truncate text-[17px] leading-snug font-medium transition-colors group-hover/card:text-brand">{job.title}</span>
      <span class="mt-0.5 block truncate text-sm text-muted-foreground">{job.company} · {timeAgo(job.createdAt)}</span>
    </span>
    {#if job.status === "CLOSED"}<Badge variant="secondary" class={badgeTone.neutral}>Closed</Badge>{/if}
  </div>

  <div class="mt-4 flex flex-wrap items-center gap-1.5">
    <Badge variant="secondary" class={badgeTone[modeTone[job.workMode]]}>{workModeLabel[job.workMode]}</Badge>
    <Badge variant="secondary" class={badgeTone.neutral}>{jobTypeLabel[job.type]}</Badge>
    <span class="inline-flex items-center gap-1 px-1 text-xs text-muted-foreground">
      <svg viewBox="0 0 24 24" class="size-3.5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" />
      </svg>
      {job.location ?? "Location not set"}
    </span>
  </div>

  {#if skills.length}
    <div class="mt-4 flex flex-wrap gap-1.5">
      {#each skills.slice(0, 4) as skill (skill.id)}
        {@const icon = skillIcon(skill.name)}
        <span class="inline-flex items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-1.5 text-xs {matchedIds.has(skill.id) ? 'border-brand bg-brand-soft font-medium text-brand' : 'border-line bg-canvas'}">
          {#if icon}<img src={icon} alt="" width="20" height="20" class="size-5 object-contain" />{/if}{skill.name}
        </span>
      {/each}
      {#if skills.length > 4}<span class="px-1 py-1 text-xs text-muted-foreground">+{skills.length - 4}</span>{/if}
    </div>
  {/if}
  {#if matched.length}
    <p class="mt-3 text-xs font-medium text-brand">Matches {matched.length} of your skills</p>
  {/if}

  <div class="min-h-5 flex-1"></div>
  <div class="flex items-center justify-between gap-3 border-t border-line pt-4 text-sm">
    {#if job.status === "OPEN" && daysLeft !== null && daysLeft >= 0}
      <span class={daysLeft <= 7 ? "font-medium text-amber-700" : "text-muted-foreground"}>
        {daysLeft === 0 ? "Closes today" : `Closes in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`}
      </span>
    {:else}
      <span class="text-muted-foreground">{job.status === "OPEN" ? "Open until filled" : "No longer accepting"}</span>
    {/if}
    <span class="inline-flex items-center gap-1 font-medium text-brand">
      View job
      <svg viewBox="0 0 16 16" class="size-4 transition-transform duration-200 group-hover/card:translate-x-1" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
        <path d="M3 8h10M9 4l4 4-4 4" />
      </svg>
    </span>
  </div>
</a>
