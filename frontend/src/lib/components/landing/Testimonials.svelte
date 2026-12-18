<!-- Up to three approved testimonials, live from the API, on the surface band. Not rendered at all when there are none.
     Built from the kit's own classes, so it looks like the sections around it. -->
<script lang="ts">
  import type { PublicTestimonial } from "../../types/api.ts";

  let { items }: { items: PublicTestimonial[] } = $props();
</script>

{#if items.length}
  <section class="section ground-surface" id="stories" aria-labelledby="stories-h">
    <div class="wrap">
      <div class="section-head">
        <h2 id="stories-h">From people who got the job. <span class="muted">Written after an acceptance on TCancy.</span></h2>
      </div>
      <div class="grid">
        {#each items as t (t.id)}
          <figure class="card quote" class:span-4={items.length === 3} class:span-6={items.length !== 3}>
            <blockquote>“{t.content}”</blockquote>
            <figcaption>{t.name ? `${t.name}${t.company ? `, hired at ${t.company}` : ""}` : "An HMTC student"}</figcaption>
          </figure>
        {/each}
      </div>
    </div>
  </section>
{/if}

<style>
  .quote { display: flex; flex-direction: column; justify-content: space-between; gap: var(--s-5); margin: 0; }
  .quote blockquote { margin: 0; font-size: var(--t-lead); line-height: 1.45; overflow-wrap: anywhere; }
  .quote figcaption { color: var(--muted); font-size: 15px; }
  @media (max-width: 1023px) { .quote { grid-column: 1 / -1; } }
</style>
