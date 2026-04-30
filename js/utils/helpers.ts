// Multiple favicon providers for better coverage
export function getFaviconUrl(url: string): string {
  try {
    const domain = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
  } catch {
    return 'https://www.google.com/s2/favicons?domain=example.com&sz=128';
  }
}

export function getFaviconUrlDuckDuckGo(url: string): string {
  try {
    const domain = new URL(url).hostname;
    return `https://icons.duckduckgo.com/ip3/${domain}.ico`;
  } catch {
    return 'https://www.google.com/s2/favicons?domain=example.com&sz=128';
  }
}

export function getDirectFaviconUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    return `${urlObj.origin}/favicon.ico`;
  } catch {
    return 'https://www.google.com/s2/favicons?domain=example.com&sz=128';
  }
}

// High-resolution company logo (Clearbit)
export function getFaviconUrlClearbit(url: string): string {
  try {
    const domain = new URL(url).hostname;
    return `https://logo.clearbit.com/${domain}`;
  } catch {
    return 'https://www.google.com/s2/favicons?domain=example.com&sz=128';
  }
}

// favicon.im service
export function getFaviconUrlFaviconIm(url: string): string {
  try {
    const domain = new URL(url).hostname;
    return `https://favicon.im/${domain}?larger=true`;
  } catch {
    return 'https://www.google.com/s2/favicons?domain=example.com&sz=128';
  }
}

// Ordered list of all favicon providers for cycling
export function getFaviconProviders(url: string): string[] {
  return [
    getFaviconUrl(url),           // Google S2
    getFaviconUrlClearbit(url),   // Clearbit logo
    getFaviconUrlFaviconIm(url),  // favicon.im
    getFaviconUrlDuckDuckGo(url), // DuckDuckGo
    getDirectFaviconUrl(url),     // /favicon.ico direct
  ];
}

// ── Emoji icon helpers ────────────────────────────────────────────────────────

export const EMOJI_PREFIX = 'emoji:';

export function isEmojiIcon(iconUrl: string | undefined): boolean {
  return !!iconUrl?.startsWith(EMOJI_PREFIX);
}

export function getEmojiFromIconUrl(iconUrl: string): string {
  return iconUrl.slice(EMOJI_PREFIX.length);
}

// Curated emoji list for the picker, grouped by use-case
export const PICKER_EMOJIS: string[] = [
  // Dev / tech
  '💻','🖥️','⌨️','🖱️','📱','⚙️','🔧','🔌','💾','📡','🛠️','🤖','🧠','⚡','🔐','🗄️',
  // Work / productivity
  '📁','📂','📄','📝','📊','📈','📉','🗂️','✅','📌','🔖','📎','🗓️','⏰','🏢','💼',
  // Media / entertainment
  '🎮','🎵','🎬','🎨','📷','📸','🎙️','📺','🎧','🎤','🎯','🕹️','🃏','♟️','🎲',
  // Finance / shopping
  '💰','💳','🛒','🏦','📦','🏷️','💹','🪙',
  // Social / communication
  '💬','📧','📨','🔔','🌐','🤝','👥','🗣️',
  // Learning / reading
  '📚','📖','🎓','🔬','🔭','🧪','💡','🌍',
  // Misc useful
  '⭐','❤️','🔥','✨','🚀','🌟','🏠','🎁','🔑','🧩',
];

