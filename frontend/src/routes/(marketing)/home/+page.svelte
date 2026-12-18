<!--
  type: software (a job board web app)
  deal: hero centred (dealt; also the reference's layout), nav nav-centre (nav-cards dealt, re-dealt: no photographs),
        close close-type, footer footer-statement, rhythm surface-pairs, buttons arrow, mark ring, ground sky
  palette: the client's own colours (start.mjs brand): blue #1a6fd1 on #f5f8fc, from the UI reference
  type: host (Host Grotesk + JetBrains Mono)
  moments: word-highlight in #why
-->
<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import LandingNav from "#lib/components/landing/LandingNav.svelte";
  import Hero from "#lib/components/landing/Hero.svelte";
  import LatestJobs from "#lib/components/landing/LatestJobs.svelte";
  import Statement from "#lib/components/landing/Statement.svelte";
  import HowItWorks from "#lib/components/landing/HowItWorks.svelte";
  import Testimonials from "#lib/components/landing/Testimonials.svelte";
  import SignupSection from "#lib/components/landing/SignupSection.svelte";
  import Closing from "#lib/components/landing/Closing.svelte";
  import { loadKit, startKit, unloadKit } from "#lib/utils/design-kit.ts";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
  let ready = $state(false);
  let originY = $state(0);

  const attrs = {
    "data-type": "software",
    "data-radius": "soft",
    "data-ground": "sky",
    "data-buttons": "arrow",
    "data-motion": "",
  };

  // Tokens exactly as `start.mjs brand` printed them.
  const tokens = `:root {
  --p-bg: #f5f8fc; --p-surface: #e9f0f9; --p-ink: #0d1b2a; --p-muted: #434e59;
  --p-accent: #1a6fd1; --p-accent-ink: #f5f8fc; --p-action: #1a6fd1; --p-action-ink: #f5f8fc;
  --p-inv-bg: #0d1b2a; --p-inv-surface: #1a2837; --p-inv-ink: #f5f8fc; --p-inv-muted: #949ca6;
  --p-inv-accent: #f5f8fc; --p-inv-accent-ink: #0d1b2a; --p-inv-action: #f5f8fc; --p-inv-action-ink: #0d1b2a;
  --font-display: "Host Grotesk", system-ui, sans-serif;
  --font-text: "Host Grotesk", system-ui, sans-serif;
  --font-mono: "JetBrains Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  --display-weight: 500;
  --display-tracking: -0.035em;
  --display-tracking-xl: -0.04em;
}`;

  onMount(async () => {
    await loadKit(attrs, tokens);
    // Zoom around the middle of the visible part, also when a reload restores a scrolled position.
    originY = scrollY + innerHeight / 2;
    ready = true;
    await startKit();
  });

  onDestroy(() => unloadKit(Object.keys(attrs)));
</script>

<svelte:head>
  <title>TCancy: the job board for HMTC ITS students and alumni</title>
  <meta
    name="description"
    content="Verified HMTC ITS alumni post openings from their companies; students and graduates apply with a PDF CV and hear back by email."
  />
  <meta name="site-kind" content="software" />
  <meta name="page-type" content="software" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="TCancy: jobs posted by HMTC ITS alumni" />
  <meta property="og:description" content="Apply with one PDF CV and get an email when your status changes." />
  <meta property="og:image" content="/share.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<!-- Hidden until the kit's stylesheets are in, so the page never flashes unstyled. -->
<div class:enter={ready} style:visibility={ready ? "visible" : "hidden"} style:--origin-y="{originY}px" style="display: contents">
  <LandingNav />
  <main id="top">
    <Hero />
    <LatestJobs jobs={data.jobs} total={data.total} />
    <Statement />
    <HowItWorks />
    <Testimonials items={data.testimonials} />
    <SignupSection />
  </main>
  <Closing />
</div>

<style>
  /* The kit makes every section at least one screen tall, which left half-empty screens; here the content sets the height. */
  main > :global(.section:not(.hero)) {
    height: auto;
    min-height: 0;
    padding-block: clamp(56px, 6vw, 88px);
    scroll-margin-top: calc(var(--nav) - 24px); /* a menu link must not put the heading under the fixed nav */
  }

  /* Menu links (#jobs, #how, #signup) glide to their section. Scoped to the kit's html attribute, so app pages
     keep an instant scroll to the top on navigation; the kit turns it off again for reduced motion. */
  :global(html[data-type="software"]) { scroll-behavior: smooth; }

  /* Picks up where the portal's exit stops: same ground colour, then the page fades in and zooms out to its size.
     The nav only fades: it is position: fixed. */
  .enter :global(> header) { animation: fade-in 0.7s ease-out backwards; }
  .enter main {
    transform-origin: 50% var(--origin-y);
    animation: fade-in 0.7s ease-out backwards, zoom-out 1.3s cubic-bezier(0.33, 1, 0.68, 1) backwards;
  }
  @keyframes fade-in { from { opacity: 0; } }
  @keyframes zoom-out { from { transform: scale(1.3); } }

  @media (prefers-reduced-motion: reduce) {
    .enter :global(> header), .enter main { animation: none; }
  }
</style>
