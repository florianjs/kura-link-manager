import {
  store,
  setSearchQuery,
  setSearchResults,
  scheduleRender,
} from '../state/store.ts';
import {
  isEmojiIcon,
  getEmojiFromIconUrl,
  getFaviconUrl,
} from '../utils/helpers.ts';
import type { LinkItem } from '../types/index.ts';
import { setHTML } from '../utils/domUtils.ts';

// ── Types ─────────────────────────────────────────────────────────────────────

type ResultItem = LinkItem & { path: string[] };

// ── State ─────────────────────────────────────────────────────────────────────

let _isOpen = false;
let _selectedIndex = -1;
let _results: ResultItem[] = [];
let _isAiLoading = false;
let _aiMessage = '';
let _typewriterTimer: ReturnType<typeof setTimeout> | null = null;
let _overlayEl: HTMLElement | null = null;
let _inputEl: HTMLInputElement | null = null;

// ── Search logic ──────────────────────────────────────────────────────────────

function flattenLinks(items: LinkItem[], path: string[] = []): ResultItem[] {
  const result: ResultItem[] = [];
  for (const item of items) {
    result.push({ ...item, path: [...path] });
    if (item.type === 'folder') {
      result.push(...flattenLinks(item.children, [...path, item.title]));
    }
  }
  return result;
}

function searchLinks(query: string): ResultItem[] {
  if (!query.trim()) return [];
  const q = query.toLowerCase().trim();
  return flattenLinks(store.links).filter((item) => {
    const titleMatch = item.title.toLowerCase().includes(q);
    const urlMatch = item.type === 'link' && item.url.toLowerCase().includes(q);
    const tagMatch =
      item.type === 'link' && (item.tags ?? []).some((t) => t.includes(q));
    const descMatch =
      item.type === 'link' && !!item.description?.toLowerCase().includes(q);
    return titleMatch || urlMatch || tagMatch || descMatch;
  });
}

function highlight(text: string, query: string): string {
  if (!query) return _esc(text);
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return _esc(text);
  return (
    _esc(text.slice(0, idx)) +
    `<mark class="search-highlight">${_esc(text.slice(idx, idx + query.length))}</mark>` +
    _esc(text.slice(idx + query.length))
  );
}

function _esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ── AI search ─────────────────────────────────────────────────────────────────

async function triggerAiSearch(query: string): Promise<void> {
  const { settings } = store;
  if (!settings.aiClassificationEnabled || !settings.openRouterApiKey) return;

  _isAiLoading = true;
  _aiMessage = '';
  renderOverlayContent();

  const allLinks = flattenLinks(store.links).filter((i) => i.type === 'link');
  const slice = allLinks.slice(0, 100);
  const lang = settings.language === 'fr' ? 'français' : 'English';

  const list = slice
    .map((i) => {
      const link = i as ResultItem & { url?: string; description?: string; tags?: string[] };
      let line = `[${i.id}] ${i.title}: ${link.url ?? ''}`;
      if (link.description) line += `\n   Description: ${link.description.slice(0, 150)}`;
      if (link.tags?.length) line += `\n   Tags: ${link.tags.join(', ')}`;
      return line;
    })
    .join('\n\n');

  const prompt = `Tu es un assistant de recherche intelligent. L'utilisateur cherche: "${query}"

Voici les bookmarks disponibles (format: [ID] titre: url):
${list}

Ta tâche:
1. Donne une réponse courte et pertinente (1-2 phrases) en ${lang}
2. Retourne les IDs des résultats les plus pertinents
3. Si aucun résultat ne correspond, retourne un tableau vide

Format JSON strict (IDs numériques exacts, sans markdown):
{ "ids": [123, 456], "message": "phrase de réponse" }`;

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${settings.openRouterApiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'moz-extension://kura',
        'X-Title': 'Kura Search',
      },
      body: JSON.stringify({
        model: settings.aiModel ?? 'openrouter/free',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 300,
        temperature: 0,
      }),
    });

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content?.trim() ?? '';
    let parsed: { ids?: number[]; message?: string } = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        try { parsed = JSON.parse(match[0]); } catch { /* ignore */ }
      }
    }

    if (parsed.ids && parsed.ids.length > 0) {
      const idSet = new Set(parsed.ids);
      _results = slice.filter((i) => idSet.has(i.id)) as ResultItem[];
      _selectedIndex = -1;
    }
    _aiMessage = parsed.message ?? '';
  } catch (e) {
    _aiMessage = settings.language === 'fr'
      ? 'Recherche IA échouée. Vérifiez votre clé OpenRouter.'
      : 'AI search failed. Check your OpenRouter key.';
  } finally {
    _isAiLoading = false;
    renderOverlayContent();
    if (_aiMessage) startTypewriter(_aiMessage);
  }
}

function startTypewriter(text: string): void {
  if (_typewriterTimer) clearTimeout(_typewriterTimer);
  const msgEl = _overlayEl?.querySelector<HTMLElement>('.search-ai-message');
  if (!msgEl) return;

  let i = 0;
  msgEl.textContent = '';
  const delay = Math.min(800 / text.length, 28);

  const tick = () => {
    if (i < text.length) {
      msgEl.textContent += text[i++];
      _typewriterTimer = setTimeout(tick, delay);
    } else {
      msgEl.dataset.done = 'true';
    }
  };
  tick();
}

// ── DOM helpers ───────────────────────────────────────────────────────────────

function iconHtml(item: ResultItem): string {
  if (item.type === 'folder') {
    const color = (item as any).color ?? '#6366f1';
    return `<span class="sr-icon sr-folder" style="color:${color}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
    </span>`;
  }
  if (item.type === 'link' && item.iconUrl && isEmojiIcon(item.iconUrl)) {
    return `<span class="sr-icon sr-emoji">${getEmojiFromIconUrl(item.iconUrl)}</span>`;
  }
  const src = (item as any).iconUrl || getFaviconUrl((item as any).url ?? '');
  return `<img class="sr-favicon" src="${_esc(src)}" loading="lazy" onerror="this.src='https://www.google.com/s2/favicons?domain=example.com&sz=64'" />`;
}

function pathHtml(path: string[]): string {
  if (!path.length) return '<span class="sr-path-root">Root</span>';
  return path
    .map((p) => `<span>${_esc(p)}</span>`)
    .join('<span class="sr-path-sep">›</span>');
}

function tagsHtml(item: ResultItem): string {
  const tags = item.type === 'link' ? (item.tags ?? []) : [];
  if (!tags.length) return '';
  return tags
    .slice(0, 3)
    .map((t) => `<span class="sr-tag">${_esc(t)}</span>`)
    .join('');
}

// ── Render ────────────────────────────────────────────────────────────────────

function renderOverlayContent(): void {
  const body = _overlayEl?.querySelector<HTMLElement>('.search-body');
  if (!body) return;

  const query = _inputEl?.value ?? '';

  // Loading state
  if (_isAiLoading) {
    setHTML(body, `<div class="search-ai-loading">
      <svg class="search-spinner" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" stroke-dasharray="31.4" stroke-dashoffset="10" stroke-linecap="round"/>
      </svg>
      <span>AI is searching…</span>
    </div>`);
    return;
  }

  const links = _results.filter((r) => r.type === 'link');
  const folders = _results.filter((r) => r.type === 'folder');
  const hasResults = _results.length > 0;
  const hasQuery = query.trim().length >= 1;
  const aiEnabled = !!(
    store.settings.aiClassificationEnabled && store.settings.openRouterApiKey
  );

  let html = '';

  // AI message
  if (_aiMessage) {
    html += `<div class="search-ai-card">
      <span class="search-ai-label">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a4 4 0 0 1 4 4v1h1a3 3 0 0 1 0 6h-1v1a4 4 0 0 1-8 0v-1H7a3 3 0 0 1 0-6h1V6a4 4 0 0 1 4-4z"/><circle cx="12" cy="12" r="1"/></svg>
        AI
      </span>
      <p class="search-ai-message"></p>
    </div>`;
  }

  // Results groups
  const renderGroup = (items: ResultItem[], label: string) => {
    if (!items.length) return '';
    let g = `<div class="search-group-label">${label}</div>`;
    items.forEach((item) => {
      const globalIdx = _results.indexOf(item);
      const active =
        globalIdx === _selectedIndex ? ' search-result-active' : '';
      const desc =
        item.type === 'link' && item.description
          ? `<span class="sr-desc">${_esc(item.description.slice(0, 80))}</span>`
          : '';
      g += `<div class="search-result${active}" data-idx="${globalIdx}" data-id="${item.id}" data-type="${item.type}" data-url="${item.type === 'link' ? _esc((item as any).url) : ''}">
        ${iconHtml(item)}
        <div class="sr-text">
          <span class="sr-title">${highlight(item.title, query)}</span>
          <div class="sr-meta">
            <span class="sr-path">${pathHtml(item.path)}</span>
            ${tagsHtml(item)}
            ${desc}
          </div>
        </div>
        <svg class="sr-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
      </div>`;
    });
    return g;
  };

  html += renderGroup(links, 'Links');
  html += renderGroup(folders, 'Folders');

  // Empty state
  if (!hasResults && hasQuery) {
    html += `<div class="search-empty">
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
      <p>No results for <strong>${_esc(query)}</strong></p>
      ${aiEnabled ? '<span class="search-ai-hint">Press <kbd>Enter</kbd> to search with AI</span>' : ''}
    </div>`;
  }

  // Idle state (no query)
  if (!hasQuery) {
    html += `<div class="search-idle">
      <span>Type to search your links…</span>
      ${aiEnabled ? '<span class="search-ai-badge"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a4 4 0 0 1 4 4v1h1a3 3 0 0 1 0 6h-1v1a4 4 0 0 1-8 0v-1H7a3 3 0 0 1 0-6h1V6a4 4 0 0 1 4-4z"/><circle cx="12" cy="12" r="1"/></svg> AI search available</span>' : ''}
    </div>`;
  }

  setHTML(body, html);

  // Restore typewriter if message was set
  if (_aiMessage) startTypewriter(_aiMessage);

  // Attach click handlers
  body.querySelectorAll<HTMLElement>('.search-result').forEach((el) => {
    el.addEventListener('mouseenter', () => {
      _selectedIndex = parseInt(el.dataset.idx ?? '-1');
      highlightSelected();
    });
    el.addEventListener('click', () => activateResult(el));
  });

  // Scroll selected into view
  const active = body.querySelector<HTMLElement>('.search-result-active');
  active?.scrollIntoView({ block: 'nearest' });

  // Footer hint
  const footer = _overlayEl?.querySelector<HTMLElement>('.search-footer');
  if (footer) {
    if (hasResults) {
      setHTML(footer, `<span><kbd>↑↓</kbd> navigate</span><span><kbd>↵</kbd> open</span><span><kbd>Esc</kbd> close</span>${aiEnabled ? '<span class="search-footer-ai"><kbd>↵</kbd> on empty → AI</span>' : ''}`);
    } else if (aiEnabled && hasQuery) {
      setHTML(footer, `<span><kbd>↵</kbd> search with AI</span><span><kbd>Esc</kbd> close</span>`);
    } else {
      setHTML(footer, `<span><kbd>Esc</kbd> close</span>`);
    }
  }
}

function highlightSelected(): void {
  _overlayEl?.querySelectorAll('.search-result').forEach((el, i) => {
    el.classList.toggle('search-result-active', i === _selectedIndex);
  });
  const active = _overlayEl?.querySelector<HTMLElement>(
    '.search-result-active',
  );
  active?.scrollIntoView({ block: 'nearest' });
}

function activateResult(el: HTMLElement): void {
  const type = el.dataset.type;
  const id = parseInt(el.dataset.id ?? '0');
  const url = el.dataset.url;

  if (type === 'link' && url) {
    window.open(url, '_blank');
    close();
  } else if (type === 'folder') {
    // Navigate into the folder
    const path = buildPathToFolder(id);
    if (path !== null) {
      store.currentPath = path;
      scheduleRender();
      close();
    }
  }
}

function buildPathToFolder(targetId: number): number[] | null {
  function search(items: LinkItem[], path: number[]): number[] | null {
    for (const item of items) {
      if (item.id === targetId) return [...path, item.id];
      if (item.type === 'folder') {
        const found = search(item.children, [...path, item.id]);
        if (found) return found;
      }
    }
    return null;
  }
  const full = search(store.links, []);
  if (!full) return null;
  return full.slice(0, -1); // currentPath is the parent path, not including the folder itself
}

// ── Overlay lifecycle ─────────────────────────────────────────────────────────

function createOverlay(): void {
  if (_overlayEl) return;

  const el = document.createElement('div');
  el.id = 'search-overlay';
  el.className = 'search-overlay';
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('role', 'dialog');
  setHTML(el, `
    <div class="search-backdrop"></div>
    <div class="search-modal">
      <div class="search-input-row">
        <svg class="search-modal-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
        </svg>
        <input id="search-overlay-input" class="search-overlay-input" type="text" placeholder="Search links, folders, tags…" autocomplete="off" spellcheck="false" />
        <kbd class="search-esc-hint">ESC</kbd>
      </div>
      <div class="search-body"></div>
      <div class="search-footer"></div>
    </div>
  `);

  document.body.appendChild(el);
  _overlayEl = el;

  _inputEl = el.querySelector('#search-overlay-input');

  // Backdrop click → close
  el.querySelector('.search-backdrop')?.addEventListener('click', close);

  // Input events
  _inputEl?.addEventListener('input', () => {
    const q = _inputEl!.value;
    _aiMessage = '';
    _results = searchLinks(q);
    _selectedIndex = -1;
    renderOverlayContent();
    // Sync legacy store for MainContent rendering
    setSearchQuery(q);
    setSearchResults(_results);
    scheduleRender();
  });

  _inputEl?.addEventListener('keydown', (e) => {
    const max = _results.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      _selectedIndex = Math.min(_selectedIndex + 1, max - 1);
      highlightSelected();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      _selectedIndex = Math.max(_selectedIndex - 1, -1);
      highlightSelected();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (_selectedIndex >= 0 && _results[_selectedIndex]) {
        const el = _overlayEl?.querySelector<HTMLElement>(
          `.search-result[data-idx="${_selectedIndex}"]`,
        );
        if (el) activateResult(el);
      } else if (_inputEl!.value.trim().length >= 2) {
        triggerAiSearch(_inputEl!.value.trim());
      }
    } else if (e.key === 'Escape') {
      close();
    }
  });
}

export function open(initialChar?: string): void {
  if (_isOpen) return;
  createOverlay();
  _isOpen = true;
  _results = [];
  _selectedIndex = -1;
  _aiMessage = '';
  _isAiLoading = false;

  _overlayEl!.classList.add('search-overlay-visible');
  document.body.classList.add('search-open');

  if (_inputEl) {
    _inputEl.value = initialChar ?? '';
    _inputEl.focus();
    if (initialChar) {
      // Trigger search immediately
      _results = searchLinks(initialChar);
      renderOverlayContent();
    } else {
      renderOverlayContent();
    }
  }
}

export function close(): void {
  if (!_isOpen) return;
  _isOpen = false;
  _overlayEl?.classList.remove('search-overlay-visible');
  document.body.classList.remove('search-open');
  if (_typewriterTimer) clearTimeout(_typewriterTimer);

  // Clear store search state
  setSearchQuery('');
  setSearchResults([]);
  scheduleRender();
}

// Keep this for compat with any external callers
export function clearSearch(): void {
  close();
}

export function handleSearch(query: string): void {
  if (!_isOpen) open(query);
}

// ── Init ──────────────────────────────────────────────────────────────────────

export function initSearchBar(): void {
  // Trigger button in nav
  const trigger = document.getElementById('search-trigger');
  trigger?.addEventListener('click', () => open());

  // ⌘K / Ctrl+K
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      if (_isOpen) close();
      else open();
      return;
    }

    // Escape when open
    if (e.key === 'Escape' && _isOpen) {
      close();
      return;
    }

    // Any printable char when not in an input/textarea → open with that char
    if (_isOpen) return;
    const target = e.target as HTMLElement;
    const isTyping =
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      target.isContentEditable;
    if (
      !isTyping &&
      e.key.length === 1 &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      e.preventDefault();
      open(e.key);
    }
  });
}
