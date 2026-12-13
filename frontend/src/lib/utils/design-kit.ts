// The landing page is built on the taste-skill design kit (plain CSS/JS copied to static/assets).
// The app pages use Tailwind, so the kit is loaded only while the landing page is mounted.
// Links into the app use data-sveltekit-reload, so leaving the landing page drops the kit's scripts too.

const BASE = "/assets";

const STYLES = [
  "system.css",
  "ui/cards.css",
  "motion/motion.css",
  "backgrounds/backgrounds.css",
  "layout/layout.css",
  "icons/icon.css",
];
const MODULES = ["system.js", "motion/motion.js", "layout/layout.js"];

function addStyle(href: string) {
  return new Promise<HTMLLinkElement>((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.kit = "";
    link.onload = link.onerror = () => resolve(link);
    document.head.append(link);
  });
}

function addScript(src: string, module = true) {
  return new Promise<void>((resolve) => {
    const script = document.createElement("script");
    if (module) script.type = "module";
    script.src = src;
    script.dataset.kit = "";
    script.onload = script.onerror = () => resolve();
    document.body.append(script);
  });
}

/** Loads the kit's stylesheets; call `start` once they are in and the page is visible. */
export async function loadKit(attrs: Record<string, string>, tokens: string) {
  const html = document.documentElement;
  for (const [k, v] of Object.entries(attrs)) html.setAttribute(k, v);
  // The hero's entrance: its words wait for motion.js, and show anyway after 700ms.
  html.classList.add("m-enter", "mo-js");
  setTimeout(() => html.classList.add("m-enter-done"), 700);
  setTimeout(() => html.classList.add("mo-safe"), 2500);

  // Page tokens go after the kit's sheets (layout.css resets some of them).
  await Promise.all(STYLES.map((s) => addStyle(`${BASE}/${s}`)));
  const style = document.createElement("style");
  style.dataset.kit = "";
  style.textContent = tokens;
  document.head.append(style);
  await addScript(`${BASE}/backgrounds/backgrounds.js`, false);
}

export async function startKit() {
  for (const m of MODULES) await addScript(`${BASE}/${m}`);
}

export function unloadKit(attrs: string[]) {
  document.querySelectorAll("[data-kit]").forEach((el) => el.remove());
  const html = document.documentElement;
  for (const k of attrs) html.removeAttribute(k);
  html.classList.remove("m-enter", "m-enter-done", "mo-js", "mo-safe");
}
