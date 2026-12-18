<script lang="ts">
  import StatCard from "#lib/components/dashboard/StatCard.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
  import * as Card from "#lib/components/ui/card/index.js";
  import { applicationStatusLabel } from "#lib/utils/format.ts";
  import type { ApplicationStatus } from "#lib/types/api.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  const o = $derived(data.overview);
</script>

<svelte:head><title>Admin overview · TCancy</title></svelte:head>

<div class="mb-8">
  <h1 class="text-3xl font-medium tracking-tight">Overview</h1>
  <p class="mt-1 text-muted-foreground">What is happening on TCancy right now.</p>
</div>

<!-- The two queues that wait for an admin come first. -->
<div class="mb-10 grid gap-4 sm:grid-cols-2">
  {#each [{ count: o.pendingAlumni, label: "alumni waiting for verification", href: "/admin/alumni", action: "Review alumni" }, { count: o.pendingTestimonials, label: "testimonials waiting for review", href: "/admin/testimonials?status=PENDING", action: "Review testimonials" }] as queue (queue.href)}
    <Card.Root size="sm">
      <Card.Content class="flex-row items-center justify-between gap-4">
        <p><span class="block text-3xl font-medium tracking-tight">{queue.count}</span><span class="text-sm text-muted-foreground">{queue.label}</span></p>
        <Button variant={queue.count ? "default" : "outline"} href={queue.href}>{queue.action}</Button>
      </Card.Content>
    </Card.Root>
  {/each}
</div>

<h2 class="mb-4 text-lg font-medium">Accounts</h2>
<div class="mb-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
  <StatCard value={o.users.byRole.APPLICANT} label="Job seekers" href="/admin/users?role=APPLICANT" />
  <StatCard value={o.users.byRole.ALUMNI} label="Alumni" href="/admin/users?role=ALUMNI" />
  <StatCard value={o.users.byRole.ADMIN} label="Admins" href="/admin/users?role=ADMIN" />
  <StatCard value={o.users.suspended} label="Suspended" href="/admin/users?status=SUSPENDED" />
</div>

<h2 class="mb-4 text-lg font-medium">Jobs and applications</h2>
<div class="grid grid-cols-2 gap-4 lg:grid-cols-6">
  <StatCard value={o.jobs.OPEN} label="Open jobs" href="/jobs" />
  <StatCard value={o.jobs.CLOSED} label="Closed jobs" />
  {#each Object.entries(o.applications) as [status, count] (status)}
    <StatCard value={count} label="{applicationStatusLabel[status as ApplicationStatus]} applications" />
  {/each}
</div>
