<!-- hero--centred: pill, centred h1, lead, two buttons, then TCancy's own applicant screen rising out of the lit frame. -->
<script lang="ts">
  import Arrow from "./Arrow.svelte";

  const applicants = [
    { initials: "RP", name: "Rina Putri", status: "Submitted", time: "2h", tone: "#cfe0f7", on: true },
    { initials: "DA", name: "Dimas Arya", status: "Reviewed", time: "1d", tone: "#d6eadf", on: false },
    { initials: "NS", name: "Nadia Safitri", status: "Accepted", time: "3d", tone: "#f3e2c7", on: false },
  ];
</script>

<section class="hero hero--centred" data-enter aria-labelledby="hero-h">
  <div class="wrap">
    <div class="hero-text">
      <div class="hero__c">
        <a class="pill" href="#how"><span>For HMTC ITS students and alumni</span><span class="muted">How it works</span></a>
        <h1 id="hero-h">The job board for HMTC ITS graduates</h1>
        <p class="hero__lead">
          Verified alumni post openings from their own companies. You apply with one PDF CV under 2 MB and get an
          email the moment your status changes.
        </p>
        <div class="btn-row">
          <a class="btn btn--primary" href="/jobs" data-sveltekit-reload>Find a job<Arrow /></a>
          <a class="btn btn--secondary" href="#signup">Post a job</a>
        </div>
      </div>

      <div class="hero__window" role="img" aria-label="TCancy's applicant screen: an alumnus accepting Rina Putri's application for a backend role">
        <div class="ly-piece win" aria-hidden="true">
          <div class="win__bar">
            <span class="win__dots"><i></i><i></i><i></i></span>
            <span><b>Backend Engineer</b> · Applicants</span>
            <span class="sp"></span>
            <span>3 applications</span>
          </div>
          <div class="win__body">
            <div class="list">
              <div class="q">Search applicants</div>
              {#each applicants as a (a.name)}
                <div class="row" class:is-on={a.on}>
                  <i style:background={a.tone}>{a.initials}</i>
                  <b>{a.name}</b>
                  <time>{a.time}</time>
                  <span>{a.status}</span>
                </div>
              {/each}
            </div>
            <div class="detail" data-ly-steps="900">
              <div class="who"><b>Rina Putri</b><span>Applied 2 hours ago</span></div>
              <div class="note">
                I built the queue service for our capstone project in Go and Postgres, and I would like to work on
                your payments backend.
              </div>
              <div class="file">
                <span class="pdf">PDF</span><b>CV_Rina_Putri.pdf</b><span>412 KB</span>
              </div>
              <div class="tool" data-step>Status set to Accepted · email sent to Rina</div>
              <div class="acts" data-step><span class="on">Accepted</span><span>Reject</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</section>

<style>
  /* Page CSS inside the visual only: TCancy's applicant window. */
  .win {
    background: #fff;
    border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent);
    border-radius: 16px;
    overflow: hidden;
    font: 400 14px/1.45 var(--font-text);
    color: var(--ink);
    box-shadow: 0 24px 60px -30px color-mix(in srgb, var(--ink) 35%, transparent);
  }
  .win__bar {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 44px;
    padding: 0 16px;
    border-bottom: 1px solid color-mix(in srgb, var(--ink) 10%, transparent);
    color: var(--muted);
    font-size: 13px;
  }
  .win__bar b { color: var(--ink); font-weight: 500; }
  .win__dots { display: flex; gap: 6px; }
  .win__dots i { width: 10px; height: 10px; border-radius: 50%; background: color-mix(in srgb, var(--ink) 14%, transparent); }
  .sp { flex: 1; }
  .win__body { display: grid; grid-template-columns: 260px 1fr; min-height: 300px; }
  .list { border-right: 1px solid color-mix(in srgb, var(--ink) 10%, transparent); padding: 12px; display: grid; align-content: start; gap: 4px; }
  .q { height: 32px; border-radius: 8px; background: var(--bg); color: var(--muted); font-size: 13px; padding: 6px 10px; margin-bottom: 6px; }
  .row { display: grid; grid-template-columns: 32px 1fr auto; column-gap: 10px; padding: 8px; border-radius: 10px; }
  .row.is-on { background: color-mix(in srgb, var(--action) 9%, transparent); }
  .row i { grid-row: span 2; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; font-style: normal; font-size: 12px; font-weight: 500; }
  .row b { font-weight: 500; }
  .row time { color: var(--muted); font-size: 12px; }
  .row span { grid-column: 2 / 4; color: var(--muted); font-size: 13px; }
  .detail { padding: 20px 24px; display: grid; align-content: start; gap: 12px; }
  .who { display: flex; align-items: baseline; gap: 10px; }
  .who b { font-weight: 500; font-size: 16px; }
  .who span { color: var(--muted); font-size: 13px; }
  .note { background: var(--bg); border-radius: 12px; padding: 12px 14px; max-width: 46ch; }
  .file { display: flex; align-items: center; gap: 10px; width: fit-content; border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); border-radius: 10px; padding: 8px 12px; }
  .file b { font-weight: 500; }
  .file span:last-child { color: var(--muted); font-size: 13px; }
  .pdf { font: 500 11px/1 var(--font-mono); color: #fff; background: #d93a2b; border-radius: 4px; padding: 4px 5px; }
  .tool { color: var(--action); font-size: 13px; font-weight: 500; }
  .acts { display: flex; gap: 8px; }
  .acts span { height: 32px; padding: 0 14px; border-radius: 8px; display: grid; place-items: center; font-size: 13px; font-weight: 500; border: 1px solid color-mix(in srgb, var(--ink) 14%, transparent); }
  .acts .on { background: var(--action); color: var(--action-ink, #fff); border-color: var(--action); }
  @media (max-width: 639px) {
    .win__body { grid-template-columns: 1fr; }
    .list, .win__bar span:last-child, .note { display: none; }
    .detail { padding: 16px; }
  }
</style>
