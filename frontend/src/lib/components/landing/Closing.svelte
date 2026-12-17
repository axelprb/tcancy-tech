<!-- footer.closing: close-type (h2, line, the big button) and the footer-statement links on the lit ground. -->
<script lang="ts">
  import Arrow from "./Arrow.svelte";

  const year = new Date().getFullYear();
</script>

<footer class="footer closing footer--statement" id="contact" aria-labelledby="close-h">
  <div class="wrap">
    <div class="closing__cta close--type">
      <div class="section-head">
        <h2 id="close-h">Start with the open jobs</h2>
        <p>No account needed to browse. Sign up when you want to apply.</p>
      </div>
      <a class="btn btn--primary btn--xl btn--wide" href="/jobs" data-sveltekit-reload>Find a job<Arrow /></a>
    </div>
    <div class="closing__links">
      <div class="grid">
        <div class="span-4 stack-4">
          <a class="nav__logo" href="#top"><span class="mark" data-mark="ring" aria-hidden="true"></span>TCancy</a>
          <p class="footer__lede">A job board for HMTC ITS students and alumni.</p>
        </div>
        <div class="span-2 start-7 footer__col">
          <h3>Jobs</h3>
          <ul>
            <li><a href="/jobs" data-sveltekit-reload>Browse jobs</a></li>
            <li><a href="#jobs">Latest openings</a></li>
          </ul>
        </div>
        <div class="span-2 footer__col">
          <h3>Accounts</h3>
          <ul>
            <li><a href="#signup">Sign up</a></li>
            <li><a href="/login" data-sveltekit-reload>Log in</a></li>
          </ul>
        </div>
        <div class="span-2 footer__col">
          <h3>Process</h3>
          <ul>
            <li><a href="#how">How it works</a></li>
            <li><a href="#why">Why alumni</a></li>
          </ul>
        </div>
      </div>
      <div class="footer__legal">
        <span>&copy; {year} TCancy</span>
      </div>
    </div>
  </div>
</footer>

<style>
  /* As tall as its content, like the sections above it (home/+page.svelte). */
  footer.closing { height: auto; min-height: 0; padding-block: clamp(56px, 6vw, 88px) var(--s-7); }
</style>
