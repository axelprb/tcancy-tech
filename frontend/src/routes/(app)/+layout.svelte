<script lang="ts">
  import AppHeader from "#lib/components/layout/AppHeader.svelte";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();
</script>

<AppHeader />
<main class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
  {@render children()}
</main>
