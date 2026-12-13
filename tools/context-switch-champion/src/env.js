// Where the game runs: standalone page, or mounted by putik.ai into a shadow root.
// On putik.ai the container carries data-share-sheet, data-games-url and data-global-leaderboard.
import React from 'react';
export const env = { root: null, embedded: false };
export const has = (attr) => !!(env.root && env.root.hasAttribute(attr));
export function emit(name, detail) {
  if (!env.root) return false;
  try { env.root.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true, detail })); return true; } catch (e) { return false; }
}
/** The page title is the site's h1 when embedded, so the game's own big titles become h2. */
export function T1({ children, className = '' }) { return React.createElement(env.embedded ? 'h2' : 'h1', { className: ('t1 ' + className).trim() }, children); }
/** Bring the top of the game into view under the site's sticky header (embedded), or scroll to top. */
export function toTop() {
  if (!env.embedded) { window.scrollTo(0, 0); return; }
  const host = env.root.getRootNode().host || env.root;
  const header = document.querySelector('.site-header'); const off = header ? header.getBoundingClientRect().height : 0;
  const top = host.getBoundingClientRect().top;
  if (top < off - 4 || top > window.innerHeight * 0.6) window.scrollTo({ top: window.scrollY + top - off, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
