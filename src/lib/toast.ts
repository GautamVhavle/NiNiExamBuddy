// src/lib/toast.ts — lazy sonner toast helper for first-paint chat modules.
// Sonner's runtime (and the Toaster) load after the chat paints; toasts are
// best-effort fire-and-forget niceties.
type Toast = typeof import('sonner')['toast']
export type ToastArgs = Parameters<Toast>

let toastPromise: Promise<Toast> | null = null

function loadToast(): Promise<Toast> {
  toastPromise ??= import('sonner').then((module) => module.toast)
  return toastPromise
}

export function showToast(...args: ToastArgs): void {
  void loadToast()
    .then((toast) => toast(...args))
    .catch(() => {})
}
