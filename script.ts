import {
  loadSettings,
  loadLinks,
  populateLinks,
} from './js/services/storage.ts';
import { renderPresets, applySettings } from './js/ui/Settings.ts';
import { renderMainContent } from './js/components/MainContent.ts';
import { renderBreadcrumbs } from './js/components/Breadcrumbs.ts';
import { setupEventListeners } from './js/ui/EventListeners.ts';
import { updateDateTime } from './js/ui/Header.ts';
import { checkBackgroundRotation } from './js/services/background.ts';
import { checkOnboarding } from './js/ui/Onboarding.ts';
import { initQuoteWidget } from './js/ui/QuoteWidget.ts';
import { initWeatherWidget } from './js/ui/WeatherWidget.ts';
import { initIpWidget } from './js/ui/IpWidget.ts';
import { initTimezoneWidget } from './js/ui/TimezoneWidget.ts';
import { initWorldClock } from './js/components/WorldClock.ts';
import { initSettingsUI } from './js/ui/Settings.ts';
import { initPrivateUnlock } from './js/ui/PrivateUnlock.ts';
import { initEditMode } from './js/ui/EditMode.ts';
import { initVideoBackgroundOnLoad } from './js/ui/settings/initializers/videoBackgroundInitializer.ts';
import { initAllWidgetDrag } from './js/ui/WidgetDrag.ts';
import {
  initHeaderWidgets,
  updateHeaderWidgets,
} from './js/ui/HeaderWidgets.ts';
import { isDev } from './js/config.ts';
import { t } from './js/i18n/i18n.ts';
import { initWhatsNew } from './js/ui/WhatsNew.ts';
import { setHTML } from './js/utils/domUtils.ts';
// resetLanguageCache import removed - English only for now

// I18n initialization for HTML elements
function initI18n() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) {
      el.textContent = t(key);
    }
  });
}

// Load HTML components dynamically
async function loadComponents() {
  const components = [
    {
      containerId: 'premium-modal-container',
      file: 'html/components/modals/premium-modal.html',
    },
    {
      containerId: 'add-link-modal-container',
      file: 'html/components/modals/add-link-modal.html',
    },
    {
      containerId: 'settings-panel-container',
      file: 'html/components/panels/settings-panel.html',
    },
    {
      containerId: 'onboarding-overlay-container',
      file: 'html/components/overlays/onboarding-overlay.html',
    },
    {
      containerId: 'help-modal-container',
      file: 'html/components/modals/help-modal.html',
    },
    {
      containerId: 'whats-new-modal-container',
      file: 'html/components/modals/whats-new-modal.html',
    },
  ];

  for (const { containerId, file } of components) {
    try {
      const response = await fetch(file);
      if (response.ok) {
        const html = await response.text();
        const container = document.getElementById(containerId);
        if (container) {
          setHTML(container, html);
        }
      } else {
        console.warn(`Failed to load component ${file}: ${response.status}`);
      }
    } catch (error) {
      console.error(`Error loading component ${file}:`, error);
    }
  }
}

// Global render function
function render(): void {
  renderBreadcrumbs();
  renderMainContent();
}

// Expose render to event listeners via custom event
document.addEventListener('render-required', render);

document.addEventListener('DOMContentLoaded', async () => {
  try {
    // Load settings first to get the correct language
    updateDateTime();
    await loadSettings();
    // resetLanguageCache(); // Disabled - English only for now
    await loadLinks();

    // Load HTML components
    await loadComponents();

    // Initialize i18n for static HTML elements
    initI18n();

    // Listen for language changes
    document.addEventListener('language-changed', initI18n);

    // I18n for static elements (after settings are loaded)
    const addFolderBtn = document.getElementById('add-folder-btn');
    if (addFolderBtn) {
      setHTML(addFolderBtn, `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="12" y1="11" x2="12" y2="17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <line x1="9" y1="14" x2="15" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `);
      addFolderBtn.title = t('addFolder');
    }

    const addLinkBtn = document.getElementById('add-link-btn');
    if (addLinkBtn) {
      setHTML(addLinkBtn, `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `);
      addLinkBtn.title = t('addLink');
    }

    // Set search placeholder with translation
    const searchInput = document.getElementById(
      'search-input'
    ) as HTMLInputElement;
    if (searchInput) {
      searchInput.placeholder = t('searchPlaceholder');
    }

    // Dev mode check - only show populate button in development
    if (isDev) {
      const headerActions = document.querySelector('.actions');
      if (headerActions) {
        // Seed Browser Bookmarks Button
        const seedBtn = document.createElement('button');
        seedBtn.id = 'seed-btn';
        seedBtn.className = 'btn-secondary';
        seedBtn.style.marginRight = '8px'; // Spacing
        setHTML(seedBtn, `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
             <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          Seed Browser
        `);
        seedBtn.onclick = async () => {
          if (
            confirm(
              'This will add dummy bookmarks to your BROWSER (Firefox/Chrome). Continue?'
            )
          ) {
            const { seedBrowserBookmarks } = await import(
              './js/services/bookmarkSeeder.ts'
            );
            await seedBrowserBookmarks();
          }
        };

        const populateBtn = document.createElement('button');
        populateBtn.id = 'populate-btn';
        populateBtn.className = 'btn-secondary';
        setHTML(populateBtn, `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          Populate App
        `);
        populateBtn.onclick = async () => {
          if (
            confirm(
              'This will overwrite existing links with demo data. Continue?'
            )
          ) {
            await populateLinks();
            window.location.reload();
          }
        };
        headerActions.insertBefore(populateBtn, headerActions.firstChild);
        headerActions.insertBefore(seedBtn, headerActions.firstChild);
      }
    }

    const settingsTitle = document.querySelector('#settings-panel h2');
    if (settingsTitle) settingsTitle.textContent = t('settings');

    // Debug: Check if links are loaded
    import('./js/state/store.ts').then(({ store }) => {
      if (!store.links || store.links.length === 0) {
        console.warn(
          'No links loaded. Attempting to re-seed or check storage.'
        );
      }
    });

    // Initial Render
    renderPresets();
    applySettings();
    initSettingsUI();
    initPrivateUnlock();
    initEditMode();
    render();
    setupEventListeners();
    initWhatsNew();
    initQuoteWidget();
    initWeatherWidget();
    initIpWidget();
    initTimezoneWidget();


    // Initialize widget drag and apply saved order after all widgets are rendered
    // Use setTimeout to ensure widgets are fully rendered
    setTimeout(() => {
      initAllWidgetDrag();
      initHeaderWidgets();
    }, 100);

    // Update header widgets every minute (for timezone)
    setInterval(updateHeaderWidgets, 60000);

    // Initialize video background rotation from Kura collection
    initVideoBackgroundOnLoad();

    // Update date every minute
    setInterval(updateDateTime, 60000);

    // Check background rotation every minute
    setInterval(checkBackgroundRotation, 60000);

    // Check for onboarding
    checkOnboarding();
  } catch (error) {
    console.error('Initialization error:', error);
    alert(t('initError') + (error as Error).message);
  }
});
