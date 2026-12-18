<!-- After an acceptance: write a testimonial, or see the one already written and its review status. -->
<script lang="ts">
  import { invalidate } from "$app/navigation";
  import { toast } from "svelte-sonner";
  import { api, fieldErrors } from "../../api/client.ts";
  import { confirmAction } from "../../state/confirm.svelte.ts";
  import type { Testimonial } from "../../types/api.ts";
  import { badgeTone } from "../common/badge-tones.ts";
  import { Badge } from "#lib/components/ui/badge/index.js";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import * as Field from "#lib/components/ui/field/index.js";
  import { Spinner } from "#lib/components/ui/spinner/index.js";
  import { Textarea } from "#lib/components/ui/textarea/index.js";

  let { applicationId, testimonial }: { applicationId: string; testimonial: Testimonial | null } = $props();

  const status = {
    PENDING: { label: "Waiting for review", tone: "amber" },
    APPROVED: { label: "On the home page", tone: "green" },
    HIDDEN: { label: "Not shown", tone: "neutral" },
  } as const;

  let content = $state("");
  let showName = $state(true);
  let error = $state("");
  let busy = $state(false);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    error = "";
    try {
      await api("/testimonials", { method: "POST", body: { applicationId, content, showName } });
      toast.success("Thanks! An admin reviews it before it shows.");
      await invalidate("app:testimonials");
    } catch (err) {
      error = fieldErrors(err).content ?? (err instanceof Error ? err.message : "Could not send it.");
    } finally {
      busy = false;
    }
  }

  async function remove(id: string) {
    if (!(await confirmAction("Delete your testimonial?", "It disappears from the home page too.", "Delete"))) return;
    await api(`/testimonials/${id}`, { method: "DELETE" });
    await invalidate("app:testimonials");
  }
</script>

<Card.Root>
  <Card.Header>
    <Card.Title><h2 class="text-lg font-medium">Your testimonial</h2></Card.Title>
    <Card.Description>Congratulations! A few words about how TCancy helped can encourage other students.</Card.Description>
  </Card.Header>
  <Card.Content>
    {#if testimonial}
      <Badge variant="secondary" class={badgeTone[status[testimonial.status].tone]}>{status[testimonial.status].label}</Badge>
      <blockquote class="mt-3 border-l-2 border-line pl-4 break-words whitespace-pre-line">{testimonial.content}</blockquote>
      <Button class="mt-4" variant="outline" onclick={() => remove(testimonial.id)}>Delete</Button>
    {:else}
      <form onsubmit={submit} class="flex flex-col gap-4">
        <Field.Field data-invalid={!!error}>
          <Field.Label for="testimonial">What would you tell other students?</Field.Label>
          <Textarea id="testimonial" bind:value={content} rows={4} minlength={20} maxlength={1000} required aria-invalid={!!error} />
          {#if error}<Field.Error>{error}</Field.Error>{:else}<Field.Description>20 to 1000 characters.</Field.Description>{/if}
        </Field.Field>
        <label class="flex items-center gap-2 text-sm">
          <input type="checkbox" bind:checked={showName} class="size-4 accent-brand" />
          Show my first name and the company
        </label>
        <Button size="lg" type="submit" class="self-start" disabled={busy || content.trim().length < 20}>
          {#if busy}<Spinner />{/if}{busy ? "Sending…" : "Send for review"}
        </Button>
      </form>
    {/if}
  </Card.Content>
</Card.Root>
