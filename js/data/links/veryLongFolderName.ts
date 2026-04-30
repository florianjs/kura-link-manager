import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const veryLongFolderLinks: LinkItem[] = [
  {
    id: 0,
    title:
      'This is a very long link title that should be truncated properly in the UI',
    url: 'https://example.com/very-long-url-path-that-goes-on-forever',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Another Extremely Long Link Title For Testing Purposes',
    url: 'https://example.com/another-long-path',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Short',
    url: 'https://short.io',
    type: 'link',
    date: 0,
  },
];

export function getVeryLongFolder(now: number): LinkItem {
  return {
    id: now + 11,
    title: t('links.veryLongFolderName'),
    type: 'folder',
    showOnHomepage: true,
    color: '#0ea5e9',
    date: now,
    children: veryLongFolderLinks.map((link, index) => ({
      ...link,
      id: now + 1100 + index,
      date: now,
    })),
  };
}
