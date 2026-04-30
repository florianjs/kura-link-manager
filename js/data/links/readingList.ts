import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const readingListLinks: LinkItem[] = [
  {
    id: 0,
    title: 'Medium',
    url: 'https://medium.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Substack',
    url: 'https://substack.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'The Verge',
    url: 'https://theverge.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Ars Technica',
    url: 'https://arstechnica.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Wired',
    url: 'https://wired.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'TechCrunch',
    url: 'https://techcrunch.com',
    type: 'link',
    date: 0,
  },
];

export function getReadingListFolder(now: number): LinkItem {
  return {
    id: now + 7,
    title: t('links.readingList'),
    type: 'folder',
    showOnHomepage: false,
    color: '#84cc16',
    date: now,
    children: readingListLinks.map((link, index) => ({
      ...link,
      id: now + 700 + index,
      date: now,
    })),
  };
}
