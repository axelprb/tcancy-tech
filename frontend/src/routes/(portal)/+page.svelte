<!-- Portal: the first screen. Wordmark + Get started + the electric HMTC mark; the button plays an exit and opens /home. -->
<script lang="ts">
  import mark from "#lib/assets/hmtc-mark.svg";
  import ElectricLogo from "#lib/components/ui/ElectricLogo.svelte";
  import SpecularButton from "#lib/components/ui/SpecularButton.svelte";

  const letters = [..."TCancy"];
  let leaving = $state(false);

  // /home loads its own design kit, so it is opened as a fresh page once the exit has played.
  function start() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return location.assign("/home");
    leaving = true;
  }
</script>

<svelte:head>
  <title>TCancy: jobs from HMTC ITS alumni</title>
  <meta name="description" content="The job board for HMTC ITS students and alumni." />
  <meta name="theme-color" content="#05080f" />
</svelte:head>

<main class="portal relative grid min-h-svh overflow-hidden bg-[#05080f] text-white" class:leaving>
  <div
    class="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-12 px-6 py-16
      md:grid-cols-[1fr_auto] md:gap-16 md:px-10"
  >
    <div class="order-2 md:order-1">
      <p class="fade text-sm font-medium tracking-wide text-[#8fb8ee]" style="--d: 150ms">HMTC ITS · Job board</p>

      <h1 class="mt-4 text-[clamp(72px,12vw,168px)] leading-[0.9] whitespace-nowrap font-medium tracking-[-0.055em]" aria-label="TCancy">
        {#each letters as letter, i (i)}
          <span class="clip" aria-hidden="true"><span class="letter" class:accent={letter === "C"} style="--i: {i}">{letter}</span></span>
        {/each}
      </h1>

      <p class="fade mt-6 max-w-md text-lg leading-relaxed text-white/75" style="--d: 650ms">
        Openings posted by verified HMTC alumni. Apply with one PDF CV and hear back by email.
      </p>

      <div class="fade mt-10" style="--d: 850ms">
        <SpecularButton
          size="lg"
          radius={18}
          tint="#ffffff"
          tintOpacity={0.04}
          textColor="#f5f5f5"
          lineColor="#ffffff"
          baseColor="#525252"
          intensity={1}
          idleIntensity={0.35}
          shineSize={10}
          shineFade={34}
          thickness={1.2}
          glow={1}
          followMouse
          proximity={250}
          onClick={start}
        >
          Get Started
        </SpecularButton>
      </div>
    </div>

    <!-- The slot only reserves the logo's place. The canvas is 3x the slot and sits behind the text (-z-10),
         so the glow fades out on the page ground instead of stopping at a box edge. -->
    <div
      class="relative order-1 aspect-square w-[min(70vw,280px)] justify-self-center md:order-2 md:w-[min(30vw,380px)]"
      role="img"
      aria-label="HMTC ITS Informatics logo"
    >
      <div class="card-in absolute top-1/2 left-1/2 -z-10 size-[300%] -translate-1/2">
        <ElectricLogo src={mark} color="#e3f1ff" glowColor="#1a8cff" scale={0.24} strands={4} bend={0.5} crackle={1.2} speed={2} />
      </div>
    </div>
  </div>

  <!-- The exit: a panel in the landing page's ground colour wipes up, then /home opens on the same colour. -->
  <div class="wipe" aria-hidden="true" onanimationend={() => location.assign("/home")}></div>
</main>

<style>
  .portal { --ease: cubic-bezier(0.2, 0.8, 0.2, 1); }

  /* Entrance: letters rise out of their line, the rest fades up, the mark settles.
     The clip leaves room for the y's descender and side bearings; only the bottom edge hides the letter. */
  .clip { display: inline-block; padding-bottom: 0.4em; margin-bottom: -0.4em; clip-path: inset(-0.6em -0.6em 0 -0.6em); }
  .letter { display: inline-block; animation: rise 1s var(--ease) both; animation-delay: calc(200ms + var(--i) * 70ms); }
  /* The C in Endeavour blue (#0056a7) with a glow, echoing the electric mark. */
  .accent {
    color: #01aeff;
    text-shadow: 0 0 0.04em #3d8fe0, 0 0 0.18em rgb(0 86 167 / 0.9), 0 0 0.45em rgb(0 86 167 / 0.55);
  }
  .fade { animation: fade-up 0.9s var(--ease) both; animation-delay: var(--d); }
  .card-in { animation: card-in 1.4s var(--ease) 400ms both; }

  /* Exit (after Get Started): letters lift away, the card drops back, the wipe covers the screen. */
  .leaving .letter { animation: leave 0.5s cubic-bezier(0.6, 0, 0.8, 0.2) both; animation-delay: calc(var(--i) * 40ms); }
  .leaving .fade { animation: fade-out 0.4s ease-in both; }
  .leaving .card-in { animation: card-out 0.7s cubic-bezier(0.6, 0, 0.8, 0.2) both; }
  .wipe { position: fixed; inset: 0; z-index: 20; background: #f5f8fc; transform: translateY(100%); pointer-events: none; }
  .leaving .wipe { animation: wipe 0.7s cubic-bezier(0.7, 0, 0.2, 1) 0.35s forwards; }

  @keyframes rise { from { transform: translateY(160%); } to { transform: none; } }
  @keyframes fade-up { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
  @keyframes card-in {
    from { opacity: 0; transform: scale(0.92); }
    to { opacity: 1; transform: none; }
  }
  @keyframes leave { to { opacity: 0; transform: translateY(-40%); } }
  @keyframes fade-out { to { opacity: 0; transform: translateY(-12px); } }
  @keyframes card-out { to { opacity: 0; transform: scale(1.08); filter: blur(6px); } }
  @keyframes wipe { to { transform: none; } }

  @media (prefers-reduced-motion: reduce) {
    .letter, .fade, .card-in { animation: none; }
  }
</style>
