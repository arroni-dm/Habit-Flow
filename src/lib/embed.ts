/**
 * Embed mode: HabitFlow running inside Team Tracker (an iframe).
 * The parent page shows its own menu, so HabitFlow hides its sidebar,
 * reports route changes up, and accepts navigate/theme messages down.
 * Only these parent origins are trusted.
 */
export const TRUSTED_PARENTS = ['https://teamdm-saa.vercel.app', 'http://localhost:3001'];

export function isEmbedded(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true; // cross-origin parent blocks access to window.top
  }
}

function parentOrigin(): string | null {
  if (!isEmbedded()) return null;
  // ancestorOrigins (Chrome/Safari) or the referrer tell us who embedded us
  const anc = (window.location as Location & { ancestorOrigins?: DOMStringList }).ancestorOrigins;
  const candidate = anc && anc.length ? anc[0] : document.referrer ? new URL(document.referrer).origin : null;
  return candidate && TRUSTED_PARENTS.includes(candidate) ? candidate : null;
}

export function postToParent(message: { type: string; [k: string]: unknown }): void {
  const origin = parentOrigin();
  if (origin) window.parent.postMessage(message, origin);
}

export function onParentMessage(handler: (data: { type?: string; [k: string]: unknown }) => void): () => void {
  const listener = (e: MessageEvent) => {
    if (e.source !== window.parent || !TRUSTED_PARENTS.includes(e.origin)) return;
    if (e.data && typeof e.data === 'object') handler(e.data);
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}
