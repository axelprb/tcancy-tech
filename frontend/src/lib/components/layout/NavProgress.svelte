<!-- A thin bar at the top while a page loads. It waits 150 ms, so quick loads show nothing. -->
<script lang="ts">
  import { navigating } from "$app/state";
  import { fade } from "svelte/transition";

  let show = $state(false);

  $effect(() => {
    if (!navigating.to) return void (show = false);
    const timer = setTimeout(() => (show = true), 150);
    return () => clearTimeout(timer);
  });
</script>

{#if show}
  <div class="progress fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-brand" role="progressbar" aria-label="Loading page" out:fade={{ duration: 200 }}></div>
{/if}

<style>
  .progress {
    view-transition-name: nav-progress;
    animation: grow 8s cubic-bezier(0.1, 0.7, 0.2, 1) forwards;
  }
  @keyframes grow {
    from { scale: 0 1; }
    to { scale: 0.9 1; }
  }
</style>
