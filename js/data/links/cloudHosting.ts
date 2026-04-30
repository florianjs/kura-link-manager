import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const cloudHostingLinks: LinkItem[] = [
  {
    id: 0,
    title: 'Vercel',
    url: 'https://vercel.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Netlify',
    url: 'https://netlify.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'AWS',
    url: 'https://aws.amazon.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Google Cloud',
    url: 'https://cloud.google.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Azure',
    url: 'https://azure.microsoft.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'DigitalOcean',
    url: 'https://digitalocean.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Cloudflare',
    url: 'https://cloudflare.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Heroku',
    url: 'https://heroku.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Railway',
    url: 'https://railway.app',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Render',
    url: 'https://render.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Fly.io',
    url: 'https://fly.io',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Supabase',
    url: 'https://supabase.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'PlanetScale',
    url: 'https://planetscale.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'MongoDB Atlas',
    url: 'https://mongodb.com/atlas',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Firebase',
    url: 'https://firebase.google.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Neon',
    url: 'https://neon.tech',
    type: 'link',
    date: 0,
  },
];

export function getCloudHostingFolder(now: number): LinkItem {
  return {
    id: now + 15,
    title: t('links.cloudHosting'),
    type: 'folder',
    showOnHomepage: false,
    color: '#38bdf8',
    date: now,
    children: cloudHostingLinks.map((link, index) => ({
      ...link,
      id: now + 1600 + index,
      date: now,
    })),
  };
}
