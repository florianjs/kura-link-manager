import { t, getLanguage } from '../i18n/i18n.ts';
import { store } from '../state/store.ts';

export function updateDateTime(): void {
  const dateText = document.getElementById('date-text');
  const greetingText = document.getElementById('greeting-text');

  const now = new Date();
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  };

  // Use app language setting for date format
  const language = getLanguage();
  if (dateText)
    dateText.textContent = now.toLocaleDateString(language, options);

  const hour = now.getHours();
  let greetingKey = 'hello';
  if (hour < 12) greetingKey = 'morning';
  else if (hour < 18) greetingKey = 'afternoon';
  else greetingKey = 'evening';

  const name = store.settings.userName || '';
  if (greetingText) {
    if (name) {
      greetingText.textContent = `${t(`greeting.${greetingKey}`)}, ${name}`;
    } else {
      greetingText.textContent = t(`greeting.${greetingKey}`);
    }
  }
}
