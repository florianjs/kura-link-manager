import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const singleItemLinks: LinkItem[] = [
  {
    id: 0,
    title: 'Only Link Here',
    url: 'https://example.com',
    type: 'link',
    date: 0,
  },
];

export function getSingleItemFolder(now: number): LinkItem {
  return {
    id: now + 10,
    title: t('links.singleItem'),
    type: 'folder',
    showOnHomepage: true,
    color: '#f43f5e',
    date: now,
    children: singleItemLinks.map((link, index) => ({
      ...link,
      id: now + 1000 + index,
      date: now,
    })),
  };
}
