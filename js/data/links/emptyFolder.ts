import { t } from '../../i18n/i18n.ts';
import type { LinkItem } from '../../types/index.ts';

export function getEmptyFolder(now: number): LinkItem {
  return {
    id: now + 9,
    title: t('links.emptyFolder'),
    type: 'folder',
    showOnHomepage: true,
    color: '#64748b',
    date: now,
    children: [],
  };
}
