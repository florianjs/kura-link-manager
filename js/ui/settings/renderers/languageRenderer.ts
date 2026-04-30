import { getLanguage, setLanguage } from '../../../i18n/i18n.ts';

export function renderLanguageSettings(): void {
  const currentLang = getLanguage();
  const languageSelect = document.getElementById(
    'language-select'
  ) as HTMLSelectElement | null;

  if (languageSelect) {
    languageSelect.value = currentLang;

    languageSelect.addEventListener('change', async () => {
      await setLanguage(languageSelect.value as 'en' | 'fr');
      // The language change will trigger a page reload via the event listener
    });
  }
}
