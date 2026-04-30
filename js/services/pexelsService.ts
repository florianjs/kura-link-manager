// Pexels Video Background Service
// Using Pexels API to fetch videos from the Kura collection for backgrounds

import { PEXELS_API_KEY } from '../config/secrets.ts';

const PEXELS_API_BASE = 'https://api.pexels.com';

// Kura collection ID on Pexels
const KURA_COLLECTION_ID = 'uprzkvq';

// How often to change the video (2 hours in milliseconds)
const VIDEO_ROTATION_INTERVAL = 1000 * 60 * 60 * 2; // 2 hours

export interface PexelsVideoFile {
  id: number;
  quality: string;
  file_type: string;
  width: number;
  height: number;
  fps: number;
  link: string;
}

export interface PexelsVideo {
  id: number;
  width: number;
  height: number;
  duration: number;
  user: {
    name: string;
    url: string;
  };
  video_files: PexelsVideoFile[];
  image: string; // Preview image
}

export interface PexelsPopularResponse {
  page: number;
  per_page: number;
  total_results: number;
  videos: PexelsVideo[];
}

export interface PexelsCollectionMediaResponse {
  page: number;
  per_page: number;
  total_results: number;
  media: (PexelsVideo & { type: 'Video' | 'Photo' })[];
}

export interface VideoBackground {
  id: number;
  url: string;
  preview: string;
  previewImage: string;
  author: string;
  authorUrl: string;
  duration: number;
}

// Video categories for search
export const VIDEO_CATEGORIES = [
  { id: 'nature', label: 'Nature', query: 'nature landscape' },
  { id: 'ocean', label: 'Ocean', query: 'ocean waves' },
  { id: 'sky', label: 'Sky', query: 'sky clouds timelapse' },
  { id: 'city', label: 'City', query: 'city night' },
  { id: 'forest', label: 'Forest', query: 'forest trees' },
  { id: 'abstract', label: 'Abstract', query: 'abstract motion' },
  { id: 'rain', label: 'Rain', query: 'rain drops' },
  { id: 'snow', label: 'Snow', query: 'snow winter' },
];

// Cache for API responses
let cachedVideos: VideoBackground[] = [];
let cachedCollectionVideos: VideoBackground[] = [];
let lastFetchTime = 0;
let lastCollectionFetchTime = 0;
const CACHE_DURATION = 1000 * 60 * 30; // 30 minutes

/**
 * Get the best quality video file (prefer HD/Full HD for backgrounds)
 */
function getBestVideoFile(
  videoFiles: PexelsVideoFile[]
): PexelsVideoFile | null {
  // Sort by quality: prefer 1080p or 720p for good balance of quality and performance
  const preferredHeights = [1080, 720, 1440, 2160, 480];

  for (const height of preferredHeights) {
    const file = videoFiles.find(
      (f) => f.height === height && f.file_type === 'video/mp4'
    );
    if (file) return file;
  }

  // Fallback to any MP4
  return videoFiles.find((f) => f.file_type === 'video/mp4') || null;
}

/**
 * Get preview quality video file (SD for thumbnails)
 */
function getPreviewVideoFile(
  videoFiles: PexelsVideoFile[]
): PexelsVideoFile | null {
  // Prefer smaller files for preview
  const file = videoFiles.find(
    (f) => f.height <= 480 && f.file_type === 'video/mp4'
  );
  if (file) return file;

  // Fallback to smallest available
  const sorted = [...videoFiles]
    .filter((f) => f.file_type === 'video/mp4')
    .sort((a, b) => a.height - b.height);
  return sorted[0] || null;
}

/**
 * Transform Pexels API response to our VideoBackground format
 */
function transformPexelsVideo(video: PexelsVideo): VideoBackground | null {
  const bestFile = getBestVideoFile(video.video_files);
  const previewFile = getPreviewVideoFile(video.video_files);

  if (!bestFile) return null;

  return {
    id: video.id,
    url: bestFile.link,
    preview: previewFile?.link || bestFile.link,
    previewImage: video.image,
    author: video.user.name,
    authorUrl: video.user.url,
    duration: video.duration,
  };
}

/**
 * Fetch popular videos from Pexels API
 */
export async function fetchPopularVideos(
  page: number = 1,
  perPage: number = 20
): Promise<VideoBackground[]> {
  try {
    const response = await fetch(
      `${PEXELS_API_BASE}/videos/popular?page=${page}&per_page=${perPage}`,
      {
        headers: {
          Authorization: PEXELS_API_KEY,
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Pexels API error: ${response.status}`);
    }

    const data: PexelsPopularResponse = await response.json();

    const videos = data.videos
      .map(transformPexelsVideo)
      .filter((v): v is VideoBackground => v !== null);

    return videos;
  } catch (error) {
    console.error('Error fetching popular videos:', error);
    return [];
  }
}

/**
 * Search videos by query
 */
export async function searchVideos(
  query: string,
  page: number = 1,
  perPage: number = 20
): Promise<VideoBackground[]> {
  try {
    const response = await fetch(
      `${PEXELS_API_BASE}/videos/search?query=${encodeURIComponent(
        query
      )}&page=${page}&per_page=${perPage}`,
      {
        headers: {
          Authorization: PEXELS_API_KEY,
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Pexels API error: ${response.status}`);
    }

    const data: PexelsPopularResponse = await response.json();

    const videos = data.videos
      .map(transformPexelsVideo)
      .filter((v): v is VideoBackground => v !== null);

    return videos;
  } catch (error) {
    console.error('Error searching videos:', error);
    return [];
  }
}

/**
 * Get a single video by ID
 */
export async function getVideoById(
  id: number
): Promise<VideoBackground | null> {
  try {
    const response = await fetch(`${PEXELS_API_BASE}/videos/videos/${id}`, {
      headers: {
        Authorization: PEXELS_API_KEY,
      },
    });

    if (!response.ok) {
      throw new Error(`Pexels API error: ${response.status}`);
    }

    const video: PexelsVideo = await response.json();
    return transformPexelsVideo(video);
  } catch (error) {
    console.error('Error fetching video:', error);
    return null;
  }
}

/**
 * Fetch videos from the Kura collection
 */
export async function fetchCollectionVideos(
  page: number = 1,
  perPage: number = 50
): Promise<VideoBackground[]> {
  try {
    const response = await fetch(
      `${PEXELS_API_BASE}/v1/collections/${KURA_COLLECTION_ID}?type=videos&page=${page}&per_page=${perPage}`,
      {
        headers: {
          Authorization: PEXELS_API_KEY,
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Pexels API error: ${response.status}`);
    }

    const data: PexelsCollectionMediaResponse = await response.json();

    const videos = data.media
      .filter((m) => m.type === 'Video')
      .map(transformPexelsVideo)
      .filter((v): v is VideoBackground => v !== null);

    return videos;
  } catch (error) {
    console.error('Error fetching collection videos:', error);
    return [];
  }
}

/**
 * Get cached collection videos or fetch new ones
 */
export async function getCollectionVideos(
  forceRefresh: boolean = false
): Promise<VideoBackground[]> {
  const now = Date.now();

  // Return cached collection videos if still valid
  if (
    !forceRefresh &&
    cachedCollectionVideos.length > 0 &&
    now - lastCollectionFetchTime < CACHE_DURATION
  ) {
    return cachedCollectionVideos;
  }

  // Fetch new videos from collection
  const videos = await fetchCollectionVideos(1, 50);

  if (videos.length > 0) {
    cachedCollectionVideos = videos;
    lastCollectionFetchTime = now;
  }

  return cachedCollectionVideos;
}

/**
 * Get cached videos or fetch new ones
 */
export async function getVideos(
  forceRefresh: boolean = false
): Promise<VideoBackground[]> {
  const now = Date.now();

  // Return cached videos if still valid
  if (
    !forceRefresh &&
    cachedVideos.length > 0 &&
    now - lastFetchTime < CACHE_DURATION
  ) {
    return cachedVideos;
  }

  // Fetch new videos
  const videos = await fetchPopularVideos(1, 30);

  if (videos.length > 0) {
    cachedVideos = videos;
    lastFetchTime = now;
  }

  return cachedVideos;
}

/**
 * Get a random video from popular videos
 */
export async function getRandomVideo(): Promise<VideoBackground | null> {
  const videos = await getVideos();

  if (videos.length === 0) {
    return null;
  }

  const randomIndex = Math.floor(Math.random() * videos.length);
  return videos[randomIndex];
}

/**
 * Get a random video from the Kura collection
 */
export async function getRandomCollectionVideo(): Promise<VideoBackground | null> {
  const videos = await getCollectionVideos();

  if (videos.length === 0) {
    // Fallback to popular videos if collection is empty
    return getRandomVideo();
  }

  const randomIndex = Math.floor(Math.random() * videos.length);
  return videos[randomIndex];
}

/**
 * Check if it's time to rotate the video (hourly)
 */
export function shouldRotateVideo(
  lastChangeTimestamp: number | undefined
): boolean {
  if (!lastChangeTimestamp) return true;
  const now = Date.now();
  return now - lastChangeTimestamp >= VIDEO_ROTATION_INTERVAL;
}

/**
 * Get video rotation interval in milliseconds
 */
export function getVideoRotationInterval(): number {
  return VIDEO_ROTATION_INTERVAL;
}

/**
 * Get videos by category
 */
export async function getVideosByCategory(
  categoryId: string
): Promise<VideoBackground[]> {
  const category = VIDEO_CATEGORIES.find((c) => c.id === categoryId);

  if (!category) {
    return getVideos();
  }

  return searchVideos(category.query, 1, 20);
}

/**
 * Get unique categories
 */
export function getCategories(): { id: string; label: string }[] {
  return VIDEO_CATEGORIES;
}
