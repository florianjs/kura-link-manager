import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const learningLinks: LinkItem[] = [
  {
    id: 0,
    title: 'Udemy',
    url: 'https://udemy.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Coursera',
    url: 'https://coursera.org',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'edX',
    url: 'https://edx.org',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Khan Academy',
    url: 'https://khanacademy.org',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Skillshare',
    url: 'https://skillshare.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Pluralsight',
    url: 'https://pluralsight.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Frontend Masters',
    url: 'https://frontendmasters.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Egghead.io',
    url: 'https://egghead.io',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Codecademy',
    url: 'https://codecademy.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'freeCodeCamp',
    url: 'https://freecodecamp.org',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'LeetCode',
    url: 'https://leetcode.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'HackerRank',
    url: 'https://hackerrank.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Codewars',
    url: 'https://codewars.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Exercism',
    url: 'https://exercism.org',
    type: 'link',
    date: 0,
  },
];

export function getLearningFolder(now: number): LinkItem {
  return {
    id: now + 14,
    title: t('links.learning'),
    type: 'folder',
    showOnHomepage: true,
    color: '#4ade80',
    date: now,
    children: learningLinks.map((link, index) => ({
      ...link,
      id: now + 1500 + index,
      date: now,
    })),
  };
}
