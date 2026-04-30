/**
 * Background Brightness Detection Service
 * Analyzes the current background (image or video) to determine if it's light or dark.
 * Used by the Auto card style mode to select appropriate theme.
 */

import { store } from '../state/store.ts';

// Threshold for determining light vs dark (0-255)
// Below this value = dark, above = light
const BRIGHTNESS_THRESHOLD = 128;
// Threshold for very bright backgrounds where we use 'none' instead of 'light'
const BRIGHT_THRESHOLD = 200;

/**
 * Analyze the brightness of an image by sampling pixels
 * @param imageUrl URL of the image to analyze
 * @returns Promise<number> Average brightness (0-255)
 */
export async function analyzeImageBrightness(
  imageUrl: string
): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        if (!ctx) {
          resolve(BRIGHTNESS_THRESHOLD); // Default to middle value
          return;
        }

        // Sample at a reduced size for performance
        const sampleSize = 100;
        canvas.width = sampleSize;
        canvas.height = sampleSize;

        ctx.drawImage(img, 0, 0, sampleSize, sampleSize);

        const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize);
        const data = imageData.data;

        let totalBrightness = 0;
        const pixelCount = data.length / 4;

        // Calculate perceived brightness using luminance formula
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          // Perceived brightness (ITU-R BT.709)
          const brightness = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          totalBrightness += brightness;
        }

        resolve(totalBrightness / pixelCount);
      } catch (error) {
        console.warn('Failed to analyze image brightness:', error);
        resolve(BRIGHTNESS_THRESHOLD);
      }
    };

    img.onerror = () => {
      console.warn('Failed to load image for brightness analysis');
      resolve(BRIGHTNESS_THRESHOLD);
    };

    img.src = imageUrl;
  });
}

/**
 * Analyze the brightness of a video frame
 * @param videoElement The video element to analyze
 * @returns number Average brightness (0-255)
 */
export function analyzeVideoBrightness(videoElement: HTMLVideoElement): number {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx || videoElement.readyState < 2) {
      return BRIGHTNESS_THRESHOLD;
    }

    const sampleSize = 100;
    canvas.width = sampleSize;
    canvas.height = sampleSize;

    ctx.drawImage(videoElement, 0, 0, sampleSize, sampleSize);

    const imageData = ctx.getImageData(0, 0, sampleSize, sampleSize);
    const data = imageData.data;

    let totalBrightness = 0;
    const pixelCount = data.length / 4;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const brightness = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      totalBrightness += brightness;
    }

    return totalBrightness / pixelCount;
  } catch (error) {
    console.warn('Failed to analyze video brightness:', error);
    return BRIGHTNESS_THRESHOLD;
  }
}

/**
 * Convert brightness value to card style
 * @param brightness 0-255 brightness value
 * @returns Card style: 'dark' for dark backgrounds, 'light' or 'none' for bright backgrounds
 */
function brightnessToCardStyle(brightness: number): 'dark' | 'light' | 'none' {
  if (brightness < BRIGHTNESS_THRESHOLD) {
    // Dark background -> dark cards
    return 'dark';
  } else if (brightness > BRIGHT_THRESHOLD) {
    // Very bright background -> no card background (none)
    return 'none';
  } else {
    // Medium bright background -> light cards for better contrast
    return 'light';
  }
}

/**
 * Analyze the current background and determine the appropriate card style
 * @returns Promise<'dark' | 'light' | 'none'> Theme recommendation
 */
export async function analyzeCurrentBackground(): Promise<
  'dark' | 'light' | 'none'
> {
  const { settings } = store;

  // For video backgrounds
  if (settings.bgType === 'video' && settings.videoBgUrl) {
    const videoElement = document.getElementById(
      'bg-video'
    ) as HTMLVideoElement;
    if (videoElement && videoElement.readyState >= 2) {
      const brightness = analyzeVideoBrightness(videoElement);
      return brightnessToCardStyle(brightness);
    }
  }

  // For Unsplash images
  if (settings.bgType === 'unsplash') {
    const { getCachedCollectionImages } = await import('./background.ts');
    const images = getCachedCollectionImages();
    const currentImage = images[settings.currentImageIndex] || images[0];

    if (currentImage?.url) {
      const brightness = await analyzeImageBrightness(currentImage.url);
      return brightnessToCardStyle(brightness);
    }
  }

  // For preset gradients, analyze by extracting background color
  if (settings.bgType === 'preset') {
    // Presets are typically dark gradients
    return 'dark';
  }

  // Default to dark cards
  return 'dark';
}

/**
 * Apply the auto card style based on background brightness analysis
 */
export async function updateAutoCardStyle(): Promise<void> {
  if (store.settings.cardStyle !== 'auto') {
    return;
  }

  const theme = await analyzeCurrentBackground();
  const root = document.documentElement;
  root.setAttribute('data-card-style', theme);
}

// Cache for auto theme to avoid frequent recalculation
let cachedAutoTheme: 'dark' | 'light' | 'none' | null = null;
let lastAnalysisTime = 0;
const ANALYSIS_COOLDOWN = 5000; // 5 seconds cooldown

/**
 * Get the cached auto theme or calculate it
 * @param forceUpdate Force recalculation ignoring cache
 */
export async function getAutoTheme(
  forceUpdate = false
): Promise<'dark' | 'light' | 'none'> {
  const now = Date.now();

  if (
    !forceUpdate &&
    cachedAutoTheme &&
    now - lastAnalysisTime < ANALYSIS_COOLDOWN
  ) {
    return cachedAutoTheme;
  }

  cachedAutoTheme = await analyzeCurrentBackground();
  lastAnalysisTime = now;

  return cachedAutoTheme;
}

/**
 * Clear the cached auto theme (call when background changes)
 */
export function clearAutoThemeCache(): void {
  cachedAutoTheme = null;
  lastAnalysisTime = 0;
}
