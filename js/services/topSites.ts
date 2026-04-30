import type { LinkItem } from '../types/index.ts';

export interface TopSite {
  title: string;
  url: string;
}

export async function getTopSites(limit: number = 5): Promise<TopSite[]> {
  if (!chrome.topSites) {
    console.warn('Top Sites permission missing or API unavailable');
    return [];
  }

  return new Promise((resolve) => {
    chrome.topSites.get((sites) => {
      resolve(sites.slice(0, limit));
    });
  });
}
