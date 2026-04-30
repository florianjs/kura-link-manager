import { setHTML } from '../utils/domUtils.ts';
/**
 * What's New notification — shows a badge + modal on version bump.
 * Dismissed state is stored in localStorage keyed by version.
 */

const WHATS_NEW_VERSION = '1.4.2';
const STORAGE_KEY = 'kura-whats-new-seen';

function hasBeenSeen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === WHATS_NEW_VERSION;
  } catch {
    return true; // Fail silently
  }
}

function markSeen(): void {
  try {
    localStorage.setItem(STORAGE_KEY, WHATS_NEW_VERSION);
  } catch {
    // ignore
  }
}

function openModal(): void {
  const modal = document.getElementById('whats-new-modal');
  if (modal) {
    modal.style.display = 'flex';
    requestAnimationFrame(() => modal.classList.add('visible'));
  }
}

function closeModal(): void {
  const modal = document.getElementById('whats-new-modal');
  if (!modal) return;
  modal.classList.remove('visible');
  modal.addEventListener('transitionend', () => {
    modal.style.display = 'none';
  }, { once: true });
  markSeen();
  hideBadge();
}

function hideBadge(): void {
  const badge = document.getElementById('whats-new-badge');
  if (badge) {
    badge.classList.add('hidden');
    setTimeout(() => badge.remove(), 300);
  }
}

export function initWhatsNew(): void {
  if (hasBeenSeen()) return;

  // Inject the badge button into .floating-actions (above the settings btn)
  const floatingActions = document.querySelector('.floating-actions');
  if (!floatingActions) return;

  const badge = document.createElement('button');
  badge.id = 'whats-new-badge';
  badge.className = 'floating-btn whats-new-badge-btn';
  badge.title = "What's New";
  setHTML(badge, `
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
    <span class="whats-new-dot"></span>
  `);

  // Insert before the first child (settings is always last)
  const settingsBtn = document.getElementById('settings-btn');
  floatingActions.insertBefore(badge, settingsBtn);

  badge.addEventListener('click', openModal);

  // Wire modal close buttons (modal loaded via fragment fetch)
  const tryWireButtons = () => {
    const closeBtn = document.getElementById('close-whats-new-btn');
    const gotItBtn = document.getElementById('whats-new-got-it-btn');
    const overlay = document.getElementById('whats-new-modal');

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (gotItBtn) gotItBtn.addEventListener('click', closeModal);
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal();
      });
    }
  };

  // The modal HTML fragment is injected later by script.ts, so wait a tick
  setTimeout(tryWireButtons, 200);
}
