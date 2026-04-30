const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

interface LinkItem {
  id: number;
  title: string;
  url: string;
  type: 'link' | 'folder';
  date: number;
  children?: LinkItem[];
  iconUrl?: string;
  tags?: string[];
  description?: string;
}

interface AiResult {
  folderId: number | null;
  tags: string[];
  description: string;
}

interface Settings {
  quickSaveFolderId?: number | null;
  aiClassificationEnabled?: boolean;
  openRouterApiKey?: string | null;
  aiModel?: string;
  language?: string;
}

// ── AI Classification via OpenRouter ─────────────────────────────────────────

const DEFAULT_AI_MODEL = 'openrouter/free';

function getFlatFolders(
  items: LinkItem[],
  prefix = '',
): { id: number; name: string }[] {
  const result: { id: number; name: string }[] = [];
  for (const item of items) {
    if (item.type === 'folder') {
      const name = prefix ? `${prefix} / ${item.title}` : item.title;
      result.push({ id: item.id, name });
      if (item.children) result.push(...getFlatFolders(item.children, name));
    }
  }
  return result;
}

async function classifyLinkWithAI(
  title: string,
  url: string,
  folders: { id: number; name: string }[],
  apiKey: string,
  model: string,
  language: string = 'en',
): Promise<AiResult> {
  const fallback: AiResult = { folderId: null, tags: [], description: '' };

  const folderSection =
    folders.length > 0
      ? `Available folders:\n${folders.map((f) => `- ${f.name}`).join('\n')}`
      : 'No folders exist yet — use "root" for the folder field.';

  const langLabel = language === 'fr' ? 'French' : 'English';

  const prompt = `You are a bookmark classifier. Given a web page title and URL, respond with a JSON object (no markdown, no code block) with these fields:
- "folder": the exact folder name from the list below that best fits, or "root" if none fits
- "tags": an array of 2–5 concise lowercase tags (e.g. ["dev", "api", "tools"])
- "description": one short sentence describing the page (max 120 chars), written in ${langLabel}

${folderSection}

Title: ${title}
URL: ${url}

Respond with raw JSON only.`;

  const response = await fetch(
    'https://openrouter.ai/api/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'moz-extension://kura',
        'X-Title': 'Kura Link Manager',
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 150,
        temperature: 0,
      }),
    },
  );

  if (!response.ok) {
    console.error(
      '[Kura AI] OpenRouter error',
      response.status,
      await response.text(),
    );
    return fallback;
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const raw = data.choices?.[0]?.message?.content?.trim() ?? '';

  let parsed: { folder?: string; tags?: unknown; description?: string };
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error('[Kura AI] Could not parse JSON response:', raw);
    return fallback;
  }

  // Resolve folder
  let folderId: number | null = null;
  const folderName =
    typeof parsed.folder === 'string' ? parsed.folder.trim() : '';
  if (folderName && folderName.toLowerCase() !== 'root') {
    const match = folders.find(
      (f) => f.name.toLowerCase() === folderName.toLowerCase(),
    );
    folderId = match?.id ?? null;
  }

  // Sanitize tags
  const tags: string[] = Array.isArray(parsed.tags)
    ? (parsed.tags as unknown[])
        .filter((t) => typeof t === 'string')
        .map((t) => (t as string).toLowerCase().trim())
        .slice(0, 5)
    : [];

  const description =
    typeof parsed.description === 'string'
      ? parsed.description.trim().slice(0, 200)
      : '';

  return { folderId, tags, description };
}

function findFolderById(items: LinkItem[], id: number): LinkItem | null {
  for (const item of items) {
    if (item.id === id && item.type === 'folder') return item;
    if (item.type === 'folder' && item.children) {
      const found = findFolderById(item.children, id);
      if (found) return found;
    }
  }
  return null;
}

function linkExistsInTree(items: LinkItem[], url: string): boolean {
  for (const item of items) {
    if (item.type === 'link' && item.url === url) return true;
    if (item.type === 'folder' && item.children) {
      if (linkExistsInTree(item.children, url)) return true;
    }
  }
  return false;
}

// ── Dynamic icon generation ──────────────────────────────────────────────────

function createIconImageData(size: number, isBookmarked: boolean): ImageData {
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  const radius = size * 0.2;

  // Background: light green if already bookmarked, black otherwise
  ctx.fillStyle = isBookmarked ? '#4ade80' : '#000000';
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, radius);
  ctx.fill();

  // White "K"
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(size * 0.58)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('K', size / 2, size / 2 + size * 0.02);

  return ctx.getImageData(0, 0, size, size);
}

function createAiLoadingIconImageData(size: number, frame: number): ImageData {
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  const radius = size * 0.2;

  // Dark background
  ctx.fillStyle = '#0a0a12';
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, radius);
  ctx.fill();

  // Small "K" in upper area
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.font = `bold ${Math.round(size * 0.36)}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('K', size / 2, size * 0.32);

  // Three animated purple dots in lower half
  const dotR = size * 0.095;
  const gap = size * 0.215;
  const cx = size / 2;
  const cy = size * 0.7;
  const activeDot = frame % 3;

  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * gap;
    ctx.fillStyle = i === activeDot ? '#a78bfa' : '#3b1d7a';
    ctx.beginPath();
    ctx.arc(x, cy, dotR, 0, Math.PI * 2);
    ctx.fill();
  }

  return ctx.getImageData(0, 0, size, size);
}

// AI animation state
let _aiAnimInterval: ReturnType<typeof setInterval> | null = null;
let _aiAnimTabId: number | null = null;
let _aiAnimFrame = 0;

function startAiIconAnimation(tabId: number): void {
  stopAiIconAnimation();
  _aiAnimTabId = tabId;
  _aiAnimFrame = 0;
  _aiAnimInterval = setInterval(async () => {
    if (_aiAnimTabId === null) return;
    try {
      await browserAPI.action.setIcon({
        tabId: _aiAnimTabId,
        imageData: {
          16: createAiLoadingIconImageData(16, _aiAnimFrame),
          48: createAiLoadingIconImageData(48, _aiAnimFrame),
        },
      });
      _aiAnimFrame = (_aiAnimFrame + 1) % 3;
    } catch {
      stopAiIconAnimation();
    }
  }, 380);
}

function stopAiIconAnimation(): void {
  if (_aiAnimInterval !== null) {
    clearInterval(_aiAnimInterval);
    _aiAnimInterval = null;
  }
  _aiAnimTabId = null;
}

async function updateIconForTab(tabId: number, url: string): Promise<void> {
  try {
    // Ignore internal browser pages
    if (
      !url ||
      url.startsWith('about:') ||
      url.startsWith('chrome:') ||
      url.startsWith('moz-extension:')
    ) {
      await browserAPI.action.setIcon({
        tabId,
        imageData: {
          16: createIconImageData(16, false),
          48: createIconImageData(48, false),
        },
      });
      return;
    }

    const result = await browserAPI.storage.local.get('links');
    const links: LinkItem[] = (result as { links?: LinkItem[] }).links || [];
    const isBookmarked = linkExistsInTree(links, url);

    await browserAPI.action.setIcon({
      tabId,
      imageData: {
        16: createIconImageData(16, isBookmarked),
        48: createIconImageData(48, isBookmarked),
      },
    });
  } catch {
    // Tab may have been closed — ignore
  }
}

// Update icon when switching tabs
browserAPI.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await browserAPI.tabs.get(activeInfo.tabId);
    if (tab.url) await updateIconForTab(activeInfo.tabId, tab.url);
  } catch {
    // ignore
  }
});

// Update icon when the URL changes in a tab
browserAPI.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (changeInfo.url) await updateIconForTab(tabId, changeInfo.url);
});

// Re-check icon after a link is saved (storage changed)
browserAPI.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local' || !changes['links']) return;
  try {
    const [activeTab] = await browserAPI.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (activeTab?.id && activeTab.url) {
      await updateIconForTab(activeTab.id, activeTab.url);
    }
  } catch {
    // ignore
  }
});

browserAPI.action.onClicked.addListener(async (tab) => {
  try {
    const result = await browserAPI.storage.local.get(['links', 'settings']);
    const links: LinkItem[] = (result as { links?: LinkItem[] }).links || [];
    const settings: Settings =
      (result as { settings?: Settings }).settings || {};

    // Already saved?
    if (linkExistsInTree(links, tab.url || '')) {
      await showBadge('Exist', '#f59e0b');
      return;
    }

    const newLink: LinkItem = {
      title: tab.title || 'Untitled',
      url: tab.url || '',
      id: Date.now(),
      type: 'link',
      date: Date.now(),
    };

    // ── Resolve target folder + AI enrichment ────────────────────────────
    let targetFolderId: number | null = settings.quickSaveFolderId ?? null;
    let savedViaAI = false;

    if (settings.aiClassificationEnabled && settings.openRouterApiKey) {
      if (tab.id) startAiIconAnimation(tab.id); // Animated purple dots
      await showBadge('AI…', '#6366f1');
      try {
        const folders = getFlatFolders(links);
        const aiModel = settings.aiModel ?? DEFAULT_AI_MODEL;
        const aiResult = await classifyLinkWithAI(
          newLink.title,
          newLink.url,
          folders,
          settings.openRouterApiKey,
          aiModel,
          settings.language ?? 'en',
        );
        if (aiResult.folderId !== null) targetFolderId = aiResult.folderId;
        if (aiResult.tags.length > 0) newLink.tags = aiResult.tags;
        if (aiResult.description) newLink.description = aiResult.description;
        savedViaAI = true;
      } catch (err) {
        console.error(
          '[Kura AI] Classification failed, falling back to default',
          err,
        );
      } finally {
        stopAiIconAnimation();
      }
    }

    // ── Insert into tree ──────────────────────────────────────────────────
    if (targetFolderId) {
      const folder = findFolderById(links, targetFolderId);
      if (folder && folder.children) {
        folder.children.push(newLink);
      } else {
        links.push(newLink);
      }
    } else {
      links.push(newLink);
    }

    await browserAPI.storage.local.set({ links });

    await showBadge(savedViaAI ? 'AI ✓' : 'Saved', '#10b981');
  } catch (error) {
    console.error('Error saving link:', error);
    await showBadge('Error', '#ef4444');
  }
});

async function showBadge(text: string, color: string): Promise<void> {
  await browserAPI.action.setBadgeText({ text });
  await browserAPI.action.setBadgeBackgroundColor({ color });

  // Clear badge after 2 seconds
  setTimeout(async () => {
    await browserAPI.action.setBadgeText({ text: '' });
  }, 2000);
}

// Create context menu on installation
browserAPI.runtime.onInstalled.addListener(() => {
  browserAPI.contextMenus.create({
    id: 'open-kura-new-window',
    title: 'Open Kura in New Window',
    contexts: ['action'],
  });
});

// Handle context menu clicks
browserAPI.contextMenus.onClicked.addListener((info: any, _tab: any) => {
  if (info.menuItemId === 'open-kura-new-window') {
    browserAPI.windows.create({
      url: 'newtab.html',
      type: 'popup',
      width: 1200,
      height: 800,
    });
  }
});
