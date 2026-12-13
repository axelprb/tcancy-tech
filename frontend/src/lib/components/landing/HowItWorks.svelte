<!-- Three open cards, one per account type, each with a piece of TCancy's own UI in its panel. -->
<section class="section" id="how" style="--hm: 2" aria-labelledby="how-h">
  <div class="wrap">
    <div class="section-head">
      <h2 id="how-h">How it works. <span class="muted">Three accounts, one shared board.</span></h2>
    </div>
    <div class="grid how">
      <article class="card card--open span-4">
        <h3>Job applications with a CV</h3>
        <p>Upload one PDF up to 2 MB, add a short note and send. You can withdraw until the owner reviews it.</p>
        <div class="panel" role="img" aria-label="The apply form with a PDF CV attached">
          <div class="mini">
            <span class="mini__label">CV</span>
            <div class="mini__file"><span class="pdf">PDF</span><b>CV_Rina_Putri.pdf</b><span>412 KB</span></div>
            <span class="mini__label">Cover note</span>
            <div class="mini__text">I built our capstone's queue service in Go.</div>
            <span class="mini__btn">Send application</span>
          </div>
        </div>
      </article>
      <article class="card card--open span-4">
        <h3>Alumni verification</h3>
        <p>Alumni upload proof of graduation. After an admin approves it, you can post, edit and close jobs.</p>
        <div class="panel" role="img" aria-label="Alumni verification steps, all three done">
          <ol class="mini mini--steps">
            <li class="done"><i></i>Proof uploaded<span>ijazah.pdf</span></li>
            <li class="done"><i></i>Checked by an admin<span>Approved</span></li>
            <li class="done"><i></i>Verified alumnus<span>You can post jobs</span></li>
          </ol>
        </div>
      </article>
      <article class="card card--open span-4">
        <h3>Job status emails</h3>
        <p>Job owners get an email for each new application. Applicants get one when their status changes.</p>
        <div class="panel" role="img" aria-label="An email telling Rina her application was accepted">
          <div class="mini mini--mail">
            <div class="mail__from"><span class="mail__av">T</span><b>TCancy</b><time>09:41</time></div>
            <b class="mail__subject">Your application was accepted</b>
            <span class="mail__line">Hi Rina, your application for Backend Engineer is now Accepted.</span>
          </div>
        </div>
      </article>
    </div>
  </div>
</section>

<style>
  .how .panel { --p-h: 300px; height: var(--p-h); display: grid; place-items: center; padding: var(--s-5); }
  .mini { width: min(100%, 300px); background: #fff; border-radius: 14px; padding: var(--s-5); display: grid; gap: var(--s-2); font-size: 14px; box-shadow: 0 16px 40px -24px color-mix(in srgb, var(--ink) 40%, transparent); }
  .mini__label { color: var(--muted); font-size: 13px; }
  .mini__file { display: flex; align-items: center; gap: 8px; border: 1px solid color-mix(in srgb, var(--ink) 12%, transparent); border-radius: 10px; padding: 8px 10px; margin-bottom: 6px; }
  .mini__file b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mini__file span:last-child { color: var(--muted); font-size: 13px; margin-left: auto; }
  .pdf { font: 500 11px/1 var(--font-mono); color: #fff; background: #d93a2b; border-radius: 4px; padding: 4px 5px; }
  .mini__text { background: var(--bg); border-radius: 10px; padding: 8px 10px; margin-bottom: 6px; }
  .mini__btn { height: 36px; border-radius: 8px; display: grid; place-items: center; background: var(--action); color: #fff; font-weight: 500; }
  .mini--steps { list-style: none; margin: 0; gap: var(--s-4); }
  .mini--steps li { display: grid; grid-template-columns: 24px 1fr; column-gap: 10px; font-weight: 500; }
  .mini--steps i { grid-row: span 2; width: 24px; height: 24px; border-radius: 50%; background: var(--action); position: relative; }
  .mini--steps i::after { content: ""; position: absolute; left: 8px; top: 5px; width: 6px; height: 10px; border: solid #fff; border-width: 0 2px 2px 0; transform: rotate(45deg); }
  .mini--steps span { color: var(--muted); font-weight: 400; font-size: 13px; }
  .mail__from { display: flex; align-items: center; gap: 8px; }
  .mail__av { width: 28px; height: 28px; border-radius: 50%; background: var(--action); color: #fff; display: grid; place-items: center; font-size: 13px; font-weight: 500; }
  .mail__from b { font-weight: 500; }
  .mail__from time { margin-left: auto; color: var(--muted); font-size: 13px; }
  .mail__subject { font-weight: 500; margin-top: 6px; }
  .mail__line { color: var(--muted); }
  @media (max-width: 639px) { .how .panel { --p-h: 220px; } }
</style>
