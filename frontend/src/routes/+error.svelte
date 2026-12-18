<script lang="ts">
  import { page } from "$app/state";
  import AppHeader from "#lib/components/layout/AppHeader.svelte";
  import { Button } from "#lib/components/ui/button/index.js";
</script>

<AppHeader />
<main class="mx-auto grid max-w-md place-items-center gap-4 px-4 py-24 text-center">
  <p class="text-sm font-medium text-brand">{page.status}</p>
  <h1 class="text-3xl font-medium tracking-tight">{page.error?.message ?? "Something went wrong"}</h1>
  <Button size="lg" href="/jobs">Browse jobs</Button>
</main>
