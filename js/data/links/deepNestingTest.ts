import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

const level2Links: LinkItem[] = [
  {
    id: 0,
    title: 'Deep Link 1',
    url: 'https://deep1.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Deep Link 2',
    url: 'https://deep2.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Deep Link 3',
    url: 'https://deep3.com',
    type: 'link',
    date: 0,
  },
];

const level1Links: LinkItem[] = [
  {
    id: 0,
    title: 'Level 1 Link',
    url: 'https://level1.com',
    type: 'link',
    date: 0,
  },
];

export function getDeepNestingTestFolder(now: number): LinkItem {
  return {
    id: now + 12,
    title: t('links.deepNestingTest'),
    type: 'folder',
    showOnHomepage: false,
    color: '#d946ef',
    date: now,
    children: [
      {
        id: now + 1200,
        title: t('links.level1'),
        type: 'folder',
        color: '#c026d3',
        date: now,
        children: [
          {
            id: now + 1210,
            title: t('links.level2'),
            type: 'folder',
            color: '#a21caf',
            date: now,
            children: level2Links.map((link, index) => ({
              ...link,
              id: now + 1211 + index,
              date: now,
            })),
          },
          {
            id: now + 1220,
            title: t('links.level2') + ' Link',
            url: 'https://level2.com',
            type: 'link',
            date: now,
          },
        ],
      },
      ...level1Links.map((link, index) => ({
        ...link,
        id: now + 1201 + index,
        date: now,
      })),
    ],
  };
}
