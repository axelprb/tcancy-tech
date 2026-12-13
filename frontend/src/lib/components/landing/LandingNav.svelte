<!-- nav-centre: the words in the middle, Log in and the main action on the right (kit: system.css .nav). -->
<script lang="ts">
  import Arrow from "./Arrow.svelte";
</script>

<header class="nav nav--centre">
  <div class="wrap nav__bar">
    <a class="skip-link" href="#top">Skip to content</a>
    <a class="nav__logo" href="#top"><span class="mark" data-mark="ring" aria-hidden="true"></span>TCancy</a>
    <nav class="nav__links" aria-label="Main">
      <div class="nav__item"><a class="nav__link" href="#jobs">Openings</a></div>
      <div class="nav__item"><a class="nav__link" href="#how">Process</a></div>
      <div class="nav__item"><a class="nav__link" href="#signup">Accounts</a></div>
    </nav>
    <div class="nav__actions">
      <a class="nav__link" href="/login" data-sveltekit-reload>Log in</a>
      <a class="btn btn--primary" href="/jobs" data-sveltekit-reload>Find a job<Arrow /></a>
    </div>
    <button class="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path d="M2 5h14M2 13h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
      </svg>
    </button>
  </div>
</header>
