import { getTopSites } from '../services/topSites.ts';
import {
  getFaviconUrl,
  getFaviconUrlDuckDuckGo,
  getDirectFaviconUrl,
} from '../utils/helpers.ts';
import { store } from '../state/store.ts';
import { t } from '../i18n/i18n.ts';
import { setHTML } from '../utils/domUtils.ts';

export async function renderTopSites(): Promise<void> {
  const container = document.getElementById('top-sites-container');
  if (!container) return;

  // Check if enabled in settings
  if (!store.settings.showTopSites) {
    container.style.display = 'none';
    return;
  }

  container.style.display = 'flex';
  setHTML(container, '');

  const sites = await getTopSites(5);

  if (sites.length === 0) {
    container.style.display = 'none';
    return;
  }

  sites.forEach((site) => {
    const link = document.createElement('a');
    link.href = site.url;
    link.className = 'top-site-link';
    link.title = site.title;

    const icon = document.createElement('img');
    icon.src = getFaviconUrl(site.url);
    icon.alt = site.title;
    icon.className = 'top-site-icon';
    icon.onerror = () => {
      // Cascade through multiple favicon providers for better coverage
      const currentSrc = icon.src;

      if (
        currentSrc.includes('google.com/s2/favicons') &&
        !currentSrc.includes('example.com')
      ) {
        // Google failed, try DuckDuckGo
        icon.src = getFaviconUrlDuckDuckGo(site.url);
      } else if (currentSrc.includes('duckduckgo.com')) {
        // DuckDuckGo failed, try direct favicon from site
        icon.src = getDirectFaviconUrl(site.url);
      } else {
        // All failed, use generic fallback
        icon.src =
          'https://www.google.com/s2/favicons?domain=example.com&sz=128';
        icon.onerror = null; // Prevent infinite loop
      }
    };

    link.appendChild(icon);
    container.appendChild(link);
  });
}
