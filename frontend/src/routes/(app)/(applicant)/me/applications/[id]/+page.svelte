<script lang="ts">
  import { openFile } from "#lib/api/client.ts";
  import TestimonialForm from "#lib/components/applications/TestimonialForm.svelte";
  import VideoButton from "#lib/components/documents/VideoButton.svelte";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import { applicationStatusLabel, applicationStatusTone, dateTime } from "#lib/utils/format.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const app = $derived(data.application);
  // The application itself is the first step; every status change follows it.
  const steps = $derived([
    { id: app.id, status: "SUBMITTED" as const, note: null, createdAt: app.createdAt },
    ...app.history.map((h) => ({ ...h, status: h.toStatus })),
  ]);
</script>

<svelte:head><title>{app.job.title} application · TCancy</title></svelte:head>

<a href="/me/applications" class="text-sm text-muted-foreground hover:text-ink">← My applications</a>
<div class="mt-4 mb-8 flex flex-wrap items-end justify-between gap-4">
  <div>
    <h1 class="text-3xl font-medium tracking-tight">{app.job.title}</h1>
    <p class="mt-1 text-muted-foreground">{app.job.company}{#if app.job.status === "CLOSED"} · Job closed{/if}</p>
  </div>
  <div class="flex flex-wrap gap-2">
    <Button variant="outline" href="/jobs/{app.job.id}">View job</Button>
    <Button variant="outline" onclick={() => openFile(`/applications/${app.id}/cv`)}>View CV</Button>
    {#if app.hasVideo}<VideoButton path="/applications/{app.id}/video" title="Your introduction video" />{/if}
  </div>
</div>

<div class="grid gap-6 lg:grid-cols-[1fr_22rem]">
  <Card.Root>
    <Card.Content class="block">
    <h2 class="mb-6 text-lg font-medium">Status history</h2>
    <ol>
      {#each steps as step, i (step.id)}
        <li class="relative pb-8 pl-8 last:pb-0">
          {#if i < steps.length - 1}<span class="absolute top-3 left-[5px] h-full w-0.5 bg-line"></span>{/if}
          <span class="absolute top-1 left-0 size-3 rounded-full {i === steps.length - 1 ? 'bg-brand' : 'bg-line'}"></span>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge variant="secondary" class={badgeTone[applicationStatusTone[step.status]]}>{applicationStatusLabel[step.status]}</Badge>
            <time class="text-sm text-muted-foreground" datetime={step.createdAt}>{dateTime(step.createdAt)}</time>
          </div>
          {#if step.note}<p class="mt-2 text-sm break-words whitespace-pre-line">{step.note}</p>{/if}
        </li>
      {/each}
    </ol>
  </Card.Content>
  </Card.Root>

  <div class="flex flex-col gap-6">
    <Card.Root class="h-fit">
      <Card.Content class="block">
        <h2 class="font-medium">Your cover note</h2>
        <p class="mt-2 text-sm break-words whitespace-pre-line text-muted-foreground">{app.coverNote ?? "You applied without a cover note."}</p>
      </Card.Content>
    </Card.Root>
    {#if app.status === "ACCEPTED" || data.testimonial}<TestimonialForm applicationId={app.id} testimonial={data.testimonial} />{/if}
  </div>
</div>
