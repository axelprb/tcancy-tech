<script lang="ts">
  import DeleteAccountForm from "#lib/components/profile/DeleteAccountForm.svelte";
  import PasswordForm from "#lib/components/profile/PasswordForm.svelte";
  import ProfileForm from "#lib/components/profile/ProfileForm.svelte";
  import { auth } from "#lib/state/auth.svelte.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<svelte:head><title>Profile · TCancy</title></svelte:head>

<div class="mx-auto max-w-3xl space-y-6">
  <div>
    <h1 class="text-3xl font-medium tracking-tight">Profile</h1>
    <p class="mt-1 break-words text-muted-foreground">Signed in as {auth.user?.email}</p>
  </div>
  {#if data.profile}<ProfileForm profile={data.profile} skills={data.skills} />{/if}
  <PasswordForm />
  <!-- Admins cannot delete themselves: there must always be one. -->
  {#if auth.user?.role !== "ADMIN"}<DeleteAccountForm />{/if}
</div>
