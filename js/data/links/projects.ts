import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

const frontendProjectsLinks: LinkItem[] = [
  {
    id: 0,
    title: 'Landing Page',
    url: 'https://example.com/landing',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Dashboard',
    url: 'https://example.com/dashboard',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'E-commerce',
    url: 'https://example.com/shop',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Portfolio',
    url: 'https://example.com/portfolio',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Blog',
    url: 'https://example.com/blog',
    type: 'link',
    date: 0,
  },
];

const backendProjectsLinks: LinkItem[] = [
  {
    id: 0,
    title: 'API Server',
    url: 'https://api.example.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Auth Service',
    url: 'https://auth.example.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Payment Service',
    url: 'https://pay.example.com',
    type: 'link',
    date: 0,
  },
];

const mobileAppsLinks: LinkItem[] = [
  {
    id: 0,
    title: 'iOS App',
    url: 'https://apps.apple.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Android App',
    url: 'https://play.google.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'React Native',
    url: 'https://reactnative.dev',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Flutter',
    url: 'https://flutter.dev',
    type: 'link',
    date: 0,
  },
];

const otherProjectsLinks: LinkItem[] = [
  {
    id: 0,
    title: t('links.projectRoadmap'),
    url: 'https://notion.so/roadmap',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: t('links.designSystem'),
    url: 'https://figma.com/design-system',
    type: 'link',
    date: 0,
  },
];

export function getProjectsFolder(now: number): LinkItem {
  return {
    id: now + 2,
    title: t('links.projects'),
    type: 'folder',
    showOnHomepage: true,
    color: '#8b5cf6',
    date: now,
    children: [
      {
        id: now + 200,
        title: t('links.frontendProjects'),
        type: 'folder',
        color: '#a855f7',
        date: now,
        children: frontendProjectsLinks.map((link, index) => ({
          ...link,
          id: now + 201 + index,
          date: now,
        })),
      },
      {
        id: now + 210,
        title: t('links.backendProjects'),
        type: 'folder',
        color: '#ec4899',
        date: now,
        children: backendProjectsLinks.map((link, index) => ({
          ...link,
          id: now + 211 + index,
          date: now,
        })),
      },
      {
        id: now + 220,
        title: t('links.mobileApps'),
        type: 'folder',
        color: '#f97316',
        date: now,
        children: mobileAppsLinks.map((link, index) => ({
          ...link,
          id: now + 221 + index,
          date: now,
        })),
      },
      ...otherProjectsLinks.map((link, index) => ({
        ...link,
        id: now + 230 + index,
        date: now,
      })),
    ],
  };
}
