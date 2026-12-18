<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { toast } from "svelte-sonner";
  import { api } from "#lib/api/client.ts";
  import { badgeTone } from "#lib/components/common/badge-tones.ts";
  import PageNav from "#lib/components/common/PageNav.svelte";
  import StatusTabs from "#lib/components/common/StatusTabs.svelte";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Empty from "#lib/components/ui/empty/index.js";
  import { date } from "#lib/utils/format.ts";
  import { move, reveal } from "#lib/utils/motion.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const tone = { PENDING: "amber", APPROVED: "green", HIDDEN: "neutral" } as const;
  const label = { PENDING: "Waiting", APPROVED: "On the home page", HIDDEN: "Hidden" } as const;

  let busy = $state<string | null>(null);

  async function moderate(id: string, status: "APPROVED" | "HIDDEN") {
    busy = id;
    try {
      await api(`/admin/testimonials/${id}`, { method: "PATCH", body: { status } });
      toast.success(status === "APPROVED" ? "Shown on the home page" : "Hidden from the home page");
      await invalidate("app:testimonials");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save the decision.");
    } finally {
      busy = null;
    }
  }
</script>

<svelte:head><title>Testimonials · TCancy</title></svelte:head>

<div class="mb-8">
  <h1 class="text-3xl font-medium tracking-tight">Testimonials</h1>
  <p class="mt-1 text-muted-foreground">Job seekers write these after being accepted. The newest three approved ones show on the home page.</p>
</div>

<div class="mb-4">
  <StatusTabs
    options={[
      { value: "", label: "Waiting" },
      { value: "APPROVED", label: "Approved" },
      { value: "HIDDEN", label: "Hidden" },
      { value: "ALL", label: "All" },
    ]}
  />
</div>

{#if data.testimonials.items.length}
  <ul class="space-y-3">
    {#each data.testimonials.items as t (t.id)}
      <li animate:move transition:reveal>
        <Card.Root size="sm">
          <Card.Content class="block">
            <div class="flex flex-wrap items-start gap-4">
              <div class="min-w-0 flex-1">
                <p class="font-medium">{t.author}</p>
                <p class="text-sm text-muted-foreground">
                  {t.job.title} at {t.job.company} · {date(t.createdAt)} · {t.showName ? "Name may be shown" : "Anonymous"}
                </p>
              </div>
              <Badge variant="secondary" class={badgeTone[tone[t.status]]}>{label[t.status]}</Badge>
            </div>
            <blockquote class="mt-3 border-l-2 border-line pl-4 break-words whitespace-pre-line">{t.content}</blockquote>
            <div class="mt-4 flex gap-2">
              {#if t.status !== "APPROVED"}<Button disabled={busy === t.id} onclick={() => moderate(t.id, "APPROVED")}>Approve</Button>{/if}
              {#if t.status !== "HIDDEN"}<Button variant="outline" disabled={busy === t.id} onclick={() => moderate(t.id, "HIDDEN")}>Hide</Button>{/if}
            </div>
          </Card.Content>
        </Card.Root>
      </li>
    {/each}
  </ul>
  <PageNav page={data.testimonials.page} totalPages={data.testimonials.totalPages} />
{:else}
  <Empty.Root class="rounded-xl border bg-card">
    <Empty.Header>
      <Empty.Title>Nothing here</Empty.Title>
      <Empty.Description>New testimonials show up in Waiting as soon as someone writes one.</Empty.Description>
    </Empty.Header>
  </Empty.Root>
{/if}
