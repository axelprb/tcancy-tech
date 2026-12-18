<script lang="ts">
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { auth, logout } from "../../state/auth.svelte.ts";
  import * as Sheet from "#lib/components/ui/sheet/index.js";
  import MenuIcon from "@lucide/svelte/icons/menu";
  import { Button } from "#lib/components/ui/button/index.js";

  type Link = { href: string; label: string };

  const links = $derived.by<Link[]>(() => {
    const role = auth.user?.role;
    const common = [{ href: "/jobs", label: "Jobs" }];
    const dashboard = { href: "/dashboard", label: "Dashboard" };
    if (role === "APPLICANT") return [dashboard, ...common, { href: "/me/applications", label: "My applications" }, { href: "/documents", label: "Documents" }];
    if (role === "ALUMNI")
      return [dashboard, ...common, { href: "/my-jobs", label: "My jobs" }, { href: "/verification", label: "Verification" }];
    if (role === "ADMIN")
      return [
        { href: "/admin", label: "Overview" },
        { href: "/admin/alumni", label: "Alumni" },
        { href: "/admin/users", label: "Users" },
        { href: "/admin/testimonials", label: "Testimonials" },
        { href: "/admin/audit", label: "Audit log" },
        ...common,
      ];
    return common;
  });

  // The longest matching link wins, so /admin/users marks "Users" and not "Overview" too.
  const currentHref = $derived(
    links
      .map((l) => l.href)
      .filter((href) => page.url.pathname === href || page.url.pathname.startsWith(href + "/"))
      .sort((a, b) => b.length - a.length)[0],
  );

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

    <nav class="hidden items-center gap-1 lg:flex" aria-label="Main">
      {#each links as link (link.href)}
        {@const current = link.href === currentHref}
        <a
          href={link.href}
          class="relative rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-ink
            aria-[current=page]:text-brand"
          aria-current={current ? "page" : undefined}
        >
          {link.label}
          <!-- One named underline: the page transition slides it to the new link. -->
          {#if current}<span class="absolute inset-x-3 -bottom-[13px] h-0.5 rounded-full bg-brand [view-transition-name:nav-current]"></span>{/if}
        </a>
      {/each}
    </nav>

    <div class="ml-auto hidden items-center gap-3 lg:flex">
      {#if auth.user}
        <a
          href="/profile"
          class="max-w-48 truncate text-sm text-muted-foreground transition hover:text-ink aria-[current=page]:text-brand"
          aria-label="Profile of {auth.user.name}"
          aria-current={page.url.pathname === "/profile" ? "page" : undefined}>{auth.user.name}</a
        >
        <Button variant="outline" onclick={onLogout}>Log out</Button>
      {:else}
        <Button variant="ghost" href="/login">Log in</Button>
        <Button href="/register">Sign up</Button>
      {/if}
    </div>

    <!-- Mobile menu: closes on any link tap. -->
    <Sheet.Root bind:open>
      <Sheet.Trigger>
        {#snippet child({ props })}
          <Button variant="outline" size="icon-lg" class="ml-auto lg:hidden" aria-label="Menu" {...props}><MenuIcon /></Button>
        {/snippet}
      </Sheet.Trigger>
      <Sheet.Content side="right" class="w-72">
        <Sheet.Header><Sheet.Title>Menu</Sheet.Title></Sheet.Header>
        <nav class="flex flex-col gap-1 px-4" aria-label="Mobile" onclick={() => (open = false)} role="presentation">
          {#each links as link (link.href)}
            <a href={link.href} class="rounded-lg px-3 py-3 text-sm font-medium hover:bg-muted">{link.label}</a>
          {/each}
          {#if auth.user}
            <a href="/profile" class="rounded-lg px-3 py-3 text-sm font-medium hover:bg-muted">Profile</a>
            <button class="rounded-lg px-3 py-3 text-left text-sm font-medium hover:bg-muted" onclick={onLogout}>
              Log out ({auth.user.name})
            </button>
          {:else}
            <a href="/login" class="rounded-lg px-3 py-3 text-sm font-medium hover:bg-muted">Log in</a>
            <a href="/register" class="rounded-lg px-3 py-3 text-sm font-medium hover:bg-muted">Sign up</a>
          {/if}
        </nav>
      </Sheet.Content>
    </Sheet.Root>
  </div>
</header>
