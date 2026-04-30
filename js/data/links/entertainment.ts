import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const entertainmentLinks: LinkItem[] = [
  {
    id: 0,
    title: 'YouTube',
    url: 'https://youtube.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Netflix',
    url: 'https://netflix.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Twitch',
    url: 'https://twitch.tv',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Disney+',
    url: 'https://disneyplus.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Prime Video',
    url: 'https://primevideo.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'HBO Max',
    url: 'https://max.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Spotify',
    url: 'https://spotify.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Apple Music',
    url: 'https://music.apple.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'SoundCloud',
    url: 'https://soundcloud.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Crunchyroll',
    url: 'https://crunchyroll.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Steam',
    url: 'https://store.steampowered.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Epic Games',
    url: 'https://epicgames.com',
    type: 'link',
    date: 0,
  },
];

export function getEntertainmentFolder(now: number): LinkItem {
  return {
    id: now + 3,
    title: t('links.entertainment'),
    type: 'folder',
    showOnHomepage: true,
    color: '#ef4444',
    date: now,
    children: entertainmentLinks.map((link, index) => ({
      ...link,
      id: now + 300 + index,
      date: now,
    })),
  };
}
