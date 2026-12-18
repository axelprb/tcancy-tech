<script lang="ts">
  import "../app.css";
  import { afterNavigate, onNavigate } from "$app/navigation";
  import favicon from "#lib/assets/favicon.svg";
  import ConfirmDialog from "#lib/components/layout/ConfirmDialog.svelte";
  import NavProgress from "#lib/components/layout/NavProgress.svelte";
  import { Toaster } from "#lib/components/ui/sonner/index.js";
  import { setRouteChanging } from "#lib/utils/motion.ts";
  import { prefersReducedMotion } from "svelte/motion";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();

  // Page transitions with the View Transitions API (styles in app.css). Browsers without it swap instantly.
  onNavigate((navigation) => {
    setRouteChanging(true);
    if (!document.startViewTransition || prefersReducedMotion.current) return;
    // A filter, tab or page link keeps the route: cross-fade only, so the page does not jump.
    document.documentElement.dataset.nav = navigation.from?.route.id === navigation.to?.route.id ? "same" : "page";
    return new Promise((resolve) => {
      // A resize mid-transition aborts it; the page still updates, so drop the rejection.
      document
        .startViewTransition(async () => {
          resolve();
          await navigation.complete;
        })
        .ready.catch(() => {});
    });
  });
  afterNavigate(() => setRouteChanging(false));
</script>

<svelte:head>
  <link rel="icon" href={favicon} type="image/svg+xml" />
</svelte:head>

<NavProgress />
{@render children()}
<ConfirmDialog />
<Toaster position="bottom-center" />
