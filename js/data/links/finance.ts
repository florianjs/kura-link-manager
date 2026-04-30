import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const financeLinks: LinkItem[] = [
  {
    id: 0,
    title: 'Bank Account',
    url: 'https://mybank.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Trading View',
    url: 'https://tradingview.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Yahoo Finance',
    url: 'https://finance.yahoo.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'CoinMarketCap',
    url: 'https://coinmarketcap.com',
    type: 'link',
    date: 0,
  },
];

export function getFinanceFolder(now: number): LinkItem {
  return {
    id: now + 8,
    title: t('links.finance'),
    type: 'folder',
    showOnHomepage: false,
    color: '#22c55e',
    date: now,
    children: financeLinks.map((link, index) => ({
      ...link,
      id: now + 800 + index,
      date: now,
    })),
  };
}
