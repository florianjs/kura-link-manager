import { setHTML } from '../utils/domUtils.ts';
/**
 * Settings UX Utilities
 * Handles save indicators, animations, and scroll behavior
 */

let saveIndicatorTimeout: ReturnType<typeof setTimeout> | null = null;

/**
 * Creates and appends the save indicator element if it doesn't exist
 */
function ensureSaveIndicator(): HTMLElement {
  let indicator = document.getElementById('save-indicator');
  if (!indicator) {
    indicator = document.createElement('div');
    indicator.id = 'save-indicator';
    indicator.className = 'save-indicator';
    setHTML(indicator, `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="20,6 9,17 4,12" />
      </svg>
      <span>Saved</span>
    `);
    document.body.appendChild(indicator);
  }
  return indicator;
}

/**
 * Shows a brief "Saved" indicator at the bottom-right of the screen
 */
export function showSaveIndicator(): void {
  const indicator = ensureSaveIndicator();

  // Clear any existing timeout
  if (saveIndicatorTimeout) {
    clearTimeout(saveIndicatorTimeout);
  }

  // Show the indicator
  indicator.classList.add('visible');

  // Hide after 1.5 seconds
  saveIndicatorTimeout = setTimeout(() => {
    indicator.classList.remove('visible');
  }, 1500);
}

/**
 * Applies a brief highlight animation to a setting item when changed
 */
export function highlightSettingChange(element: HTMLElement | null): void {
  if (!element) return;

  // Find the closest setting-item parent
  const settingItem = element.closest(
    '.setting-item, .widget-subsection, .backup-method'
  );
  if (!settingItem) return;

  // Remove class if already present (to restart animation)
  settingItem.classList.remove('setting-changed');

  // Force reflow to restart animation
  void (settingItem as HTMLElement).offsetWidth;

  // Add animation class
  settingItem.classList.add('setting-changed');
}

/**
 * Scrolls the settings panel content to the top
 */
export function scrollSettingsToTop(): void {
  const settingsContent = document.querySelector('.settings-content');
  if (settingsContent) {
    settingsContent.scrollTop = 0;
  }
}

/**
 * Switches to a specific section in the settings panel (tab-based navigation)
 */
export function scrollToSettingsSection(sectionId: string): void {
  activateSettingsTab(sectionId);
}

/**
 * Activates a settings section by ID and updates the tab highlight
 */
function activateSettingsTab(sectionId: string): void {
  const sections = document.querySelectorAll('.settings-section-collapsible');
  const tabs = document.querySelectorAll('.settings-tab');

  sections.forEach((s) => {
    s.classList.remove('active');
    if (s.tagName === 'DETAILS') {
      (s as HTMLDetailsElement).open = false;
    }
  });

  tabs.forEach((t) => t.classList.remove('active'));

  const targetSection = document.getElementById(sectionId);
  if (targetSection) {
    targetSection.classList.add('active');
    if (targetSection.tagName === 'DETAILS') {
      (targetSection as HTMLDetailsElement).open = true;
    }
    // Scroll content area back to top when switching tabs
    const settingsContent = document.querySelector('.settings-content');
    if (settingsContent) settingsContent.scrollTop = 0;
  }

  const targetTab = document.querySelector<HTMLElement>(
    `.settings-tab[data-section="${sectionId}"]`
  );
  if (targetTab) targetTab.classList.add('active');
}

/**
 * Enhanced save function that shows the save indicator
 */
export function saveWithFeedback(
  saveFn: () => void,
  element?: HTMLElement | null
): void {
  saveFn();
  showSaveIndicator();
  if (element) {
    highlightSettingChange(element);
  }
}

/**
 * Initialize tab navigation for settings panel
 */
export function initSettingsQuickNav(): void {
  const tabs = document.querySelectorAll<HTMLElement>('.settings-tab');

  // Activate Display tab by default (ensure initial state is correct)
  const firstActive = document.querySelector<HTMLElement>('.settings-tab.active');
  if (firstActive) {
    const defaultId = firstActive.dataset.section;
    if (defaultId) {
      const defaultSection = document.getElementById(defaultId);
      if (defaultSection) {
        defaultSection.classList.add('active');
        if (defaultSection.tagName === 'DETAILS') {
          (defaultSection as HTMLDetailsElement).open = true;
        }
      }
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const sectionId = tab.dataset.section;
      if (sectionId) activateSettingsTab(sectionId);
    });
  });
}
