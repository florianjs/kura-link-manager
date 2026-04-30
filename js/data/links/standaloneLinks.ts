import type { LinkItem } from '../../types/index.ts';

export const standaloneLinks: LinkItem[] = [
  {
    id: 0,
    title: 'Google',
    url: 'https://google.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Gmail',
    url: 'https://mail.google.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Google Drive',
    url: 'https://drive.google.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Google Calendar',
    url: 'https://calendar.google.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Wikipedia',
    url: 'https://wikipedia.org',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Amazon',
    url: 'https://amazon.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'eBay',
    url: 'https://ebay.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Etsy',
    url: 'https://etsy.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Apple',
    url: 'https://apple.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Microsoft',
    url: 'https://microsoft.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Product Hunt',
    url: 'https://producthunt.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Indie Hackers',
    url: 'https://indiehackers.com',
    type: 'link',
    date: 0,
  },
];

export function getStandaloneLinks(now: number): LinkItem[] {
  return standaloneLinks.map((link, index) => ({
    ...link,
    id: now + 1300 + index,
    date: now,
  }));
}
