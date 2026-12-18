<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from "svelte/elements";

  type Props = (HTMLButtonAttributes & HTMLAnchorAttributes) & {
    variant?: "primary" | "secondary" | "ghost";
    size?: "md" | "sm";
    block?: boolean;
    children: Snippet;
  };

  let { variant = "primary", size = "md", block = false, href, class: cls = "", children, ...rest }: Props = $props();

  const styles = {
    primary: "bg-brand text-white hover:bg-brand-dark",
    secondary: "border border-line bg-white text-ink hover:border-brand hover:text-brand",
    ghost: "text-ink hover:bg-surface",
  };
  const classes = $derived(
    [
      "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition",
      "hover:-translate-y-px active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
      size === "md" ? "h-11 px-5 text-sm" : "h-9 px-3.5 text-sm",
      block ? "w-full" : "",
      styles[variant],
      cls,
    ].join(" "),
  );
</script>

{#if href}
  <a {href} class={classes} {...rest}>{@render children()}</a>
{:else}
  <button class={classes} {...rest}>{@render children()}</button>
{/if}
