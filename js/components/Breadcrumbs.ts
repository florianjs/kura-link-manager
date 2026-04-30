import { store, setCurrentPath } from '../state/store.ts';
import { getFolderById } from '../actions/linkActions.ts';
import { clearSearch } from '../ui/SearchBar.ts';
import { t } from '../i18n/i18n.ts';
import { setHTML } from '../utils/domUtils.ts';

export function renderBreadcrumbs(): void {
  const breadcrumbsContainer = document.getElementById('breadcrumbs');
  if (!breadcrumbsContainer) return;

  setHTML(breadcrumbsContainer, '');

  const home = document.createElement('span');
  home.className =
    store.currentPath.length === 0 ? 'breadcrumb-current' : 'breadcrumb-item';
  home.textContent = t('home');
  home.onclick = () => {
    clearSearch();
    setCurrentPath([]);
    document.dispatchEvent(new CustomEvent('render-required'));
  };
  breadcrumbsContainer.appendChild(home);

  store.currentPath.forEach((folderId, index) => {
    const separator = document.createElement('span');
    separator.className = 'breadcrumb-separator';
    separator.textContent = '/';
    breadcrumbsContainer.appendChild(separator);

    const folder = getFolderById(folderId);
    const isLast = index === store.currentPath.length - 1;

    const item = document.createElement('span');
    item.className = isLast ? 'breadcrumb-current' : 'breadcrumb-item';
    item.textContent = folder ? folder.title : t('unknown');
    if (!isLast) {
      item.onclick = () => {
        clearSearch();
        setCurrentPath(store.currentPath.slice(0, index + 1));
        document.dispatchEvent(new CustomEvent('render-required'));
      };
    }
    breadcrumbsContainer.appendChild(item);
  });
}
