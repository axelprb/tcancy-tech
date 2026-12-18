<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { auth, logout } from "../../state/auth.svelte.ts";
  import { reveal } from "../../utils/motion.ts";
  import Button from "../ui/Button.svelte";

  type Link = { href: string; label: string };

  const links = $derived.by<Link[]>(() => {
    const role = auth.user?.role;
    const common = [{ href: "/jobs", label: "Jobs" }];
    const dashboard = { href: "/dashboard", label: "Dashboard" };
    if (role === "APPLICANT") return [dashboard, ...common, { href: "/me/applications", label: "My applications" }, { href: "/documents", label: "Documents" }];
    if (role === "ALUMNI")
      return [dashboard, ...common, { href: "/my-jobs", label: "My jobs" }, { href: "/verification", label: "Verification" }];
    if (role === "ADMIN") return [...common, { href: "/admin/alumni", label: "Alumni queue" }];
    return common;
  });

  let open = $state(false);

  async function onLogout() {
    await logout();
    goto("/login");
  }
</script>

<!-- Named for the page transition, so the header stays still while the page under it changes. -->
<header class="sticky top-0 z-20 border-b border-line bg-white/95 [view-transition-name:app-header]">
  <div class="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
    <!-- The landing page loads its own design kit, so it is opened as a fresh document. -->
    <a href="/home" data-sveltekit-reload class="flex items-center gap-2 text-lg font-semibold tracking-tight">
      <svg viewBox="0 0 24 24" class="size-6 text-brand" aria-hidden="true">
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="4" />
      </svg>
      TCancy
    </a>

    <nav class="hidden items-center gap-1 md:flex" aria-label="Main">
      {#each links as link (link.href)}
        {@const current = page.url.pathname.startsWith(link.href)}
        <a
          href={link.href}
          class="relative rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:text-ink
            aria-[current=page]:text-brand"
          aria-current={current ? "page" : undefined}
        >
          {link.label}
          <!-- One named underline: the page transition slides it to the new link. -->
          {#if current}<span class="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-brand [view-transition-name:nav-current]"></span>{/if}
        </a>
      {/each}
    </nav>

    <div class="ml-auto hidden items-center gap-3 md:flex">
      {#if auth.user}
        <a
          href="/profile"
          class="max-w-48 truncate text-sm text-muted transition hover:text-ink aria-[current=page]:text-brand"
          aria-label="Profile of {auth.user.name}"
          aria-current={page.url.pathname === "/profile" ? "page" : undefined}>{auth.user.name}</a
        >
        <Button variant="secondary" size="sm" onclick={onLogout}>Log out</Button>
      {:else}
        <Button variant="ghost" size="sm" href="/login">Log in</Button>
        <Button size="sm" href="/register">Sign up</Button>
      {/if}
    </div>

    <button
      class="ml-auto grid size-10 place-items-center rounded-lg border border-line md:hidden"
      aria-label="Menu"
      aria-expanded={open}
      onclick={() => (open = !open)}
    >
      <svg viewBox="0 0 18 18" class="size-4" aria-hidden="true">
        <path d="M2 5h14M2 13h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
      </svg>
    </button>
  </div>

  {#if open}
    <!-- Mobile menu: closes on any link tap. -->
    <nav class="border-t border-line px-4 py-3 md:hidden" aria-label="Mobile" transition:reveal>
      <div class="flex flex-col gap-1" role="presentation" onclick={() => (open = false)}>
        {#each links as link (link.href)}
          <a href={link.href} class="rounded-lg px-3 py-3 text-sm font-medium hover:bg-surface">{link.label}</a>
        {/each}
        {#if auth.user}
          <a href="/profile" class="rounded-lg px-3 py-3 text-sm font-medium hover:bg-surface">Profile</a>
          <button class="rounded-lg px-3 py-3 text-left text-sm font-medium hover:bg-surface" onclick={onLogout}>
            Log out ({auth.user.name})
          </button>
        {:else}
          <a href="/login" class="rounded-lg px-3 py-3 text-sm font-medium hover:bg-surface">Log in</a>
          <a href="/register" class="rounded-lg px-3 py-3 text-sm font-medium hover:bg-surface">Sign up</a>
        {/if}
      </div>
    </nav>
  {/if}
</header>
