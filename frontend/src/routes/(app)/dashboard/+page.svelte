<script lang="ts">
  import AlumniDashboard from "#lib/components/dashboard/AlumniDashboard.svelte";
  import ApplicantDashboard from "#lib/components/dashboard/ApplicantDashboard.svelte";
  import { auth } from "#lib/state/auth.svelte.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head><title>Dashboard · TCancy</title></svelte:head>

<h1 class="text-3xl font-medium tracking-tight">Dashboard</h1>
<p class="mt-1 mb-8 text-muted-foreground">
  Hi {auth.user?.name},
  {data.alumni ? "here is how your job posts are doing." : "here is where your applications stand."}
</p>

{#if data.alumni}<AlumniDashboard {...data.alumni} />{:else if data.applicant}<ApplicantDashboard {...data.applicant} />{/if}
