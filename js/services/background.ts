import { store, updateSettings } from '../state/store.ts';
import { saveSettings } from './storage.ts';
import { applySettings } from '../ui/Settings.ts';
import { UNSPLASH_IMAGES, DEFAULT_UNSPLASH_COLLECTION } from '../config/constants.ts';
import { clearAutoThemeCache } from './backgroundBrightness.ts';
import { fetchCollectionImages } from './unsplashScraper.ts';
import type { UnsplashImage } from '../types/index.ts';

const COLLECTION_CACHE_KEY = 'kura-unsplash-collection-cache';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface CollectionCache {
  images: UnsplashImage[];
  timestamp: number;
  collectionUrl: string;
}

function readCollectionCache(collectionUrl: string): UnsplashImage[] | null {
  try {
    const raw = localStorage.getItem(COLLECTION_CACHE_KEY);
    if (!raw) return null;
    const cache: CollectionCache = JSON.parse(raw);
    if (
      cache.collectionUrl !== collectionUrl ||
      Date.now() - cache.timestamp > CACHE_TTL_MS
    ) return null;
    return cache.images.length > 0 ? cache.images : null;
  } catch {
    return null;
  }
}

function writeCollectionCache(collectionUrl: string, images: UnsplashImage[]): void {
  try {
    const cache: CollectionCache = { images, timestamp: Date.now(), collectionUrl };
    localStorage.setItem(COLLECTION_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore storage errors
  }
}

/** Synchronous: returns cached images or static fallback — never fetches. */
export function getCachedCollectionImages(): UnsplashImage[] {
  const customImages = store.settings.customUnsplashImages;
  if (customImages?.length) return customImages;
  return readCollectionCache(DEFAULT_UNSPLASH_COLLECTION) ?? UNSPLASH_IMAGES;
}

async function getCollectionImages(): Promise<UnsplashImage[]> {
  const collectionUrl = store.settings.customUnsplashImages?.length
    ? null // user has custom images, skip collection fetch
    : DEFAULT_UNSPLASH_COLLECTION;

  if (!collectionUrl) return UNSPLASH_IMAGES;

  // 1. Return from cache if fresh
  const cached = readCollectionCache(collectionUrl);
  if (cached) return cached;

  // 2. Try to fetch live
  try {
    const fetched = await fetchCollectionImages(collectionUrl);
    if (fetched.length > 0) {
      writeCollectionCache(collectionUrl, fetched);
      return fetched;
    }
  } catch {
    // fall through to static fallback
  }

  // 3. Fallback to hardcoded list
  return UNSPLASH_IMAGES;
}

export async function rotateUnsplashImage(): Promise<void> {
  const customImages = store.settings.customUnsplashImages;
  const images = customImages?.length
    ? customImages
    : await getCollectionImages();

  let newIndex: number;
  do {
    newIndex = Math.floor(Math.random() * images.length);
  } while (newIndex === store.settings.currentImageIndex && images.length > 1);

  // Store fetched images so applySettings can use them for credit display
  if (!customImages?.length) {
    updateSettings({ _cachedCollectionImages: images } as any);
  }

  clearAutoThemeCache();
  updateSettings({ currentImageIndex: newIndex, lastBgUpdate: Date.now() });
  saveSettings();
  applySettings();
}

export function checkBackgroundRotation(): void {
  if (store.settings.bgType === 'unsplash') {
    const now = Date.now();
    // Rotate every 6 hours (21600000 ms)
    if (now - store.settings.lastBgUpdate > 21600000) {
      void rotateUnsplashImage();
    }
  }
}
