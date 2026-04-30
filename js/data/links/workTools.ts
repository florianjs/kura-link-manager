import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export const workToolsLinks: LinkItem[] = [
  {
    id: 0,
    title: 'Slack',
    url: 'https://slack.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Notion',
    url: 'https://notion.so',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Figma',
    url: 'https://figma.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Linear',
    url: 'https://linear.app',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Jira',
    url: 'https://atlassian.com/jira',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Asana',
    url: 'https://asana.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Trello',
    url: 'https://trello.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Monday',
    url: 'https://monday.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Miro',
    url: 'https://miro.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Loom',
    url: 'https://loom.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Calendly',
    url: 'https://calendly.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Zoom',
    url: 'https://zoom.us',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Google Meet',
    url: 'https://meet.google.com',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: 'Confluence',
    url: 'https://atlassian.com/confluence',
    type: 'link',
    date: 0,
  },
  {
    id: 0,
    title: '1Password',
    url: 'https://1password.com',
    type: 'link',
    date: 0,
  },
];

export function getWorkToolsFolder(now: number): LinkItem {
  return {
    id: now + 5,
    title: t('links.workTools'),
    type: 'folder',
    showOnHomepage: true,
    color: '#f59e0b',
    date: now,
    children: workToolsLinks.map((link, index) => ({
      ...link,
      id: now + 500 + index,
      date: now,
    })),
  };
}
