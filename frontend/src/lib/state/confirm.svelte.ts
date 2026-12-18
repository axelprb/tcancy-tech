// An awaitable replacement for window.confirm(), drawn by ConfirmDialog (mounted once in the root layout).
type Request = { title: string; description: string; action: string; resolve: (ok: boolean) => void };

export const confirmState = $state<{ request: Request | null }>({ request: null });

export function confirmAction(title: string, description: string, action: string): Promise<boolean> {
  confirmState.request?.resolve(false); // a second request replaces an open one
  return new Promise((resolve) => (confirmState.request = { title, description, action, resolve }));
}

export function answer(ok: boolean) {
  confirmState.request?.resolve(ok);
  confirmState.request = null;
}
