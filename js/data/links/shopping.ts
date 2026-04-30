import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const shoppingLinks: LinkItem[] = [
  {
    id: 0,
    title: 'Amazon',
    url: 'https://amazon.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'AliExpress',
    url: 'https://aliexpress.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'ASOS',
    url: 'https://asos.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Zalando',
    url: 'https://zalando.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Nike',
    url: 'https://nike.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Adidas',
    url: 'https://adidas.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Apple Store',
    url: 'https://apple.com/shop',
    type: 'link',
    date: 0,
  },
];

export function getShoppingFolder(now: number): LinkItem {
  return {
    id: now + 13,
    title: t('links.shopping'),
    type: 'folder',
    showOnHomepage: true,
    color: '#fb923c',
    date: now,
    children: shoppingLinks.map((link, index) => ({
      ...link,
      id: now + 1400 + index,
      date: now,
    })),
  };
}
