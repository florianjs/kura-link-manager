import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const aiToolsLinks: LinkItem[] = [
  {
    id: 0,
    title: 'ChatGPT',
    url: 'https://chat.openai.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Claude',
    url: 'https://claude.ai',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Gemini',
    url: 'https://gemini.google.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Perplexity',
    url: 'https://perplexity.ai',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Midjourney',
    url: 'https://midjourney.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'DALL-E',
    url: 'https://openai.com/dall-e',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Stable Diffusion',
    url: 'https://stability.ai',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Runway',
    url: 'https://runwayml.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Copilot',
    url: 'https://github.com/features/copilot',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Cursor',
    url: 'https://cursor.sh',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'v0.dev',
    url: 'https://v0.dev',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Hugging Face',
    url: 'https://huggingface.co',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Replicate',
    url: 'https://replicate.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'OpenRouter',
    url: 'https://openrouter.ai',
    type: 'link',
    date: 0,
  },
];

export function getAiToolsFolder(now: number): LinkItem {
  return {
    id: now + 6,
    title: t('links.aiTools'),
    type: 'folder',
    showOnHomepage: true,
    color: '#06b6d4',
    date: now,
    children: aiToolsLinks.map((link, index) => ({
      ...link,
      id: now + 600 + index,
      date: now,
    })),
  };
}
