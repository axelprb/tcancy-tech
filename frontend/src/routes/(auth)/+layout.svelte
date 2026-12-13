<script lang="ts">
  import AppHeader from "#lib/components/layout/AppHeader.svelte";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();
</script>

<AppHeader />
<main class="grid min-h-[calc(100svh-4rem)] place-items-center px-4 py-10">
  <div class="w-full max-w-md">
    {@render children()}
  </div>
</main>
