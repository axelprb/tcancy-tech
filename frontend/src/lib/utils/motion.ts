// Shared Svelte transitions for the app pages: one curve and short durations, off for reduced motion.
// They are also off while the route changes, because the page transition already animates the swap.
import { flip } from "svelte/animate";
import { quintOut } from "svelte/easing"; // the same curve as --ease-out in app.css
import { prefersReducedMotion } from "svelte/motion";
import { slide } from "svelte/transition";

let routeChanging = false;
export const setRouteChanging = (value: boolean) => (routeChanging = value);

const ms = (duration: number) => (routeChanging || prefersReducedMotion.current ? 0 : duration);

/** Height and opacity, for blocks that open, close or join a list. */
export const reveal = (node: Element) => slide(node, { duration: ms(220), easing: quintOut });

/** Moves list items to their new place when others join or leave. */
export const move = (node: Element, rects: { from: DOMRect; to: DOMRect }) =>
  flip(node, rects, { duration: ms(260), easing: quintOut });
