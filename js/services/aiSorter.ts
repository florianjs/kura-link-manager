import { store } from '../state/store.ts';
import { moveItemToFolder, moveItemToRoot, addFolder } from '../actions/linkActions.ts';
import { updateItem } from '../actions/linkActions.ts';
import type { Link, LinkItem } from '../types/index.ts';

interface SingleClassifyResult {
  folder: string;
  isNew: boolean;
  tags: string[];
  description: string;
}

export type { SingleClassifyResult };

interface SortInstruction {
  id: number;
  folder: string; // exact folder name or "root"
  tags: string[];
  description: string;
}

interface SortProgress {
  total: number;
  done: number;
  status: 'idle' | 'running' | 'done' | 'error';
  message: string;
}

export type ProgressCallback = (p: SortProgress) => void;

// Flatten all links (not folders) from the tree
function getAllLinks(items: LinkItem[]): Link[] {
  const result: Link[] = [];
  for (const item of items) {
    if (item.type === 'link') result.push(item);
    else if (item.type === 'folder') result.push(...getAllLinks(item.children));
  }
  return result;
}

// Flatten all folders with their full path names
function getAllFolders(
  items: LinkItem[],
  prefix = '',
): { id: number; name: string }[] {
  const result: { id: number; name: string }[] = [];
  for (const item of items) {
    if (item.type === 'folder') {
      const name = prefix ? `${prefix} / ${item.title}` : item.title;
      result.push({ id: item.id, name });
      result.push(...getAllFolders(item.children, name));
    }
  }
  return result;
}

// Parse JSON robustly (with regex fallback like kumo)
function parseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    const match = raw.match(/\[[\s\S]*\]/) ?? raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callOpenRouter(
  prompt: string,
  apiKey: string,
  model: string,
): Promise<string> {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'moz-extension://kura',
      'X-Title': 'Kura AI Sorter',
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 2000,
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${await res.text()}`);
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data.choices?.[0]?.message?.content?.trim() ?? '';
}

function buildPrompt(
  links: Link[],
  folders: { id: number; name: string }[],
  language: string,
): string {
  const lang = language === 'fr' ? 'French' : 'English';
  const folderList =
    folders.length > 0
      ? folders.map((f) => `- ${f.name}`).join('\n')
      : '(no folders yet — use "root" for everything)';

  const linkList = links
    .map(
      (l) =>
        `[${l.id}] ${l.title} — ${l.url}${l.description ? `\n   Current desc: ${l.description}` : ''}${l.tags?.length ? `\n   Current tags: ${l.tags.join(', ')}` : ''}`,
    )
    .join('\n\n');

  return `You are a smart bookmark organizer. Classify each bookmark into the best existing folder.

Existing folders (use EXACT names):
${folderList}

Rules:
- Use "root" if no folder fits well
- Assign 2–4 lowercase tags per link (reuse existing tags when they fit)
- Write a 1-sentence description in ${lang}
- Prioritize existing folders over creating new ones

Bookmarks to classify:
${linkList}

Return ONLY a JSON array, no markdown:
[
  { "id": 1234, "folder": "exact folder name or root", "tags": ["tag1", "tag2"], "description": "one sentence" },
  ...
]`;
}

// Apply a batch of instructions to the store
async function applyInstructions(
  instructions: SortInstruction[],
  folders: { id: number; name: string }[],
): Promise<{ moved: number; tagged: number }> {
  let moved = 0;
  let tagged = 0;

  for (const inst of instructions) {
    // Update tags + description in-place
    const patch: Partial<Link> = {};
    if (inst.tags.length > 0) patch.tags = inst.tags;
    if (inst.description) patch.description = inst.description;
    if (Object.keys(patch).length > 0) {
      await updateItem(inst.id, patch as any);
      tagged++;
    }

    // Move to folder
    const targetFolder = folders.find(
      (f) => f.name.toLowerCase() === inst.folder.toLowerCase(),
    );
    if (inst.folder.toLowerCase() === 'root') {
      await moveItemToRoot(inst.id);
      moved++;
    } else if (targetFolder) {
      await moveItemToFolder(inst.id, targetFolder.id);
      moved++;
    }
  }

  return { moved, tagged };
}

function buildSinglePrompt(
  title: string,
  url: string,
  folders: { id: number; name: string }[],
  language: string,
): string {
  const lang = language === 'fr' ? 'French' : 'English';
  const folderList =
    folders.length > 0
      ? folders.map((f) => `- ${f.name}`).join('\n')
      : '(no folders yet)';

  return `You are a smart bookmark organizer. Classify this bookmark.

Existing folders:
${folderList}

Bookmark: ${title} — ${url}

Rules:
- If an existing folder fits well, use its EXACT name and set "isNew": false
- If no folder fits, suggest a short new folder name and set "isNew": true
- Assign 2–4 lowercase tags
- Write a 1-sentence description in ${lang}

Return ONLY a JSON object, no markdown:
{ "folder": "folder name", "isNew": false, "tags": ["tag1", "tag2"], "description": "one sentence" }`;
}

export async function classifyAndPlaceSingleLink(
  linkId: number,
  title: string,
  url: string,
): Promise<void> {
  const { settings } = store;
  if (!settings.aiClassificationEnabled || !settings.openRouterApiKey) return;

  const apiKey = settings.openRouterApiKey;
  const model = settings.aiModel ?? 'openrouter/free';
  const language = settings.language ?? 'en';
  const folders = getAllFolders(store.links);

  try {
    const prompt = buildSinglePrompt(title, url, folders, language);
    const raw = await callOpenRouter(prompt, apiKey, model);
    const result = parseJson<SingleClassifyResult>(raw);

    if (!result || !result.folder) {
      console.warn('[Kura AI] Could not parse classify response:', raw);
      return;
    }

    // Update tags + description
    const patch: Partial<Link> = {};
    if (result.tags?.length > 0) patch.tags = result.tags;
    if (result.description) patch.description = result.description;
    if (Object.keys(patch).length > 0) {
      await updateItem(linkId, patch as any);
    }

    // Move to folder
    if (result.folder.toLowerCase() === 'root') {
      // Already at root, nothing to do
      return;
    }

    if (result.isNew) {
      const newFolderId = await addFolder(result.folder);
      await moveItemToFolder(linkId, newFolderId);
    } else {
      const target = folders.find(
        (f) => f.name.toLowerCase() === result.folder.toLowerCase(),
      );
      if (target) {
        await moveItemToFolder(linkId, target.id);
      }
    }
  } catch (err) {
    console.error('[Kura AI] classifyAndPlaceSingleLink error:', err);
  }
}

const BATCH_SIZE = 25; // links per API call

export async function autoSortAllLinks(
  onProgress: ProgressCallback,
): Promise<void> {
  const { settings } = store;

  if (!settings.aiClassificationEnabled || !settings.openRouterApiKey) {
    onProgress({
      total: 0,
      done: 0,
      status: 'error',
      message:
        'AI not configured. Enable it and add your OpenRouter key first.',
    });
    return;
  }

  const apiKey = settings.openRouterApiKey;
  const model = settings.aiModel ?? 'openrouter/free';
  const language = settings.language ?? 'en';

  const allLinks = getAllLinks(store.links);
  const folders = getAllFolders(store.links);
  const total = allLinks.length;

  if (total === 0) {
    onProgress({
      total: 0,
      done: 0,
      status: 'done',
      message: 'No links to sort.',
    });
    return;
  }

  onProgress({
    total,
    done: 0,
    status: 'running',
    message: `Classifying ${total} links…`,
  });

  let done = 0;
  const batches: Link[][] = [];
  for (let i = 0; i < allLinks.length; i += BATCH_SIZE) {
    batches.push(allLinks.slice(i, i + BATCH_SIZE));
  }

  let totalMoved = 0;
  let totalTagged = 0;

  for (let b = 0; b < batches.length; b++) {
    const batch = batches[b];
    onProgress({
      total,
      done,
      status: 'running',
      message: `Batch ${b + 1}/${batches.length} — classifying ${batch.length} links…`,
    });

    try {
      const prompt = buildPrompt(batch, folders, language);
      const raw = await callOpenRouter(prompt, apiKey, model);
      const instructions = parseJson<SortInstruction[]>(raw);

      if (!instructions || !Array.isArray(instructions)) {
        console.warn('[Kura AI Sort] Could not parse batch response:', raw);
      } else {
        const { moved, tagged } = await applyInstructions(
          instructions,
          folders,
        );
        totalMoved += moved;
        totalTagged += tagged;
      }
    } catch (err) {
      console.error('[Kura AI Sort] Batch error:', err);
      onProgress({
        total,
        done,
        status: 'error',
        message: `Error: ${(err as Error).message}`,
      });
      return;
    }

    done += batch.length;
    onProgress({
      total,
      done,
      status: done >= total ? 'done' : 'running',
      message:
        done >= total
          ? `Done! ${totalMoved} links moved, ${totalTagged} enriched with tags & descriptions.`
          : `${done}/${total} links processed…`,
    });
  }
}

/**
 * Fetch AI suggestions for a single link without saving anything.
 * Returns tags, description, and an optional existing folder match.
 */
export async function fetchAIFill(
  title: string,
  url: string,
): Promise<(SingleClassifyResult & { resolvedFolderId?: number }) | null> {
  const { settings } = store;
  if (!settings.aiClassificationEnabled || !settings.openRouterApiKey) return null;

  const apiKey = settings.openRouterApiKey;
  const model = settings.aiModel ?? 'openrouter/free';
  const language = settings.language ?? 'en';
  const folders = getAllFolders(store.links);

  const prompt = buildSinglePrompt(title, url, folders, language);
  const raw = await callOpenRouter(prompt, apiKey, model);
  const result = parseJson<SingleClassifyResult>(raw);

  if (!result || !result.folder) return null;

  // Resolve folder id only for existing folders
  let resolvedFolderId: number | undefined;
  if (!result.isNew && result.folder.toLowerCase() !== 'root') {
    const match = folders.find(
      (f) => f.name.toLowerCase() === result.folder.toLowerCase(),
    );
    if (match) resolvedFolderId = match.id;
  }

  return { ...result, resolvedFolderId };
}
