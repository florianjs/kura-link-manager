import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const socialMediaLinks: LinkItem[] = [
  {
    id: 0,
    title: 'Twitter/X',
    url: 'https://x.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Reddit',
    url: 'https://reddit.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Instagram',
    url: 'https://instagram.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'LinkedIn',
    url: 'https://linkedin.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'TikTok',
    url: 'https://tiktok.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Discord',
    url: 'https://discord.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Mastodon',
    url: 'https://mastodon.social',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Bluesky',
    url: 'https://bsky.app',
    type: 'link',
    date: 0,
  },
];

export function getSocialMediaFolder(now: number): LinkItem {
  return {
    id: now + 4,
    title: t('links.socialMedia'),
    type: 'folder',
    showOnHomepage: true,
    color: '#10b981',
    date: now,
    children: socialMediaLinks.map((link, index) => ({
      ...link,
      id: now + 400 + index,
      date: now,
    })),
  };
}
