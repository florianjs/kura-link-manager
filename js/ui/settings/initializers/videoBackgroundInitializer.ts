import { store, updateSettings } from '../../../state/store.ts';
import { saveSettings } from '../../../services/storage.ts';
import {
  getRandomCollectionVideo,
  shouldRotateVideo,
} from '../../../services/pexelsService.ts';
import { setHTML } from '../../../utils/domUtils.ts';

// Import applySettings dynamically
let applySettings: () => void;

// Video rotation interval reference
let videoRotationInterval: ReturnType<typeof setInterval> | null = null;

// Export function to update video UI
export function updateVideoUIExternal(): void {
  const currentVideoInfo = document.getElementById('current-video-info');
  const currentVideoAuthor = document.getElementById('current-video-author');
  const hasVideo = !!store.settings.videoBgUrl;

  if (currentVideoInfo) {
    currentVideoInfo.style.display = hasVideo ? 'block' : 'none';
  }

  if (hasVideo && currentVideoAuthor) {
    currentVideoAuthor.textContent = store.settings.videoBgAuthor || 'Pexels';
  }
}

// Video Background Settings (Premium feature)
export async function initVideoBackgroundSettings(): Promise<void> {
  const bgTypeInputs = document.querySelectorAll(
    'input[name="bg-type"]'
  ) as NodeListOf<HTMLInputElement>;
  const videoBlurInput = document.getElementById(
    'video-blur'
  ) as HTMLInputElement | null;
  const videoBrightnessInput = document.getElementById(
    'video-brightness'
  ) as HTMLInputElement | null;

  // Handle background type changes
  bgTypeInputs.forEach((input) => {
    input.addEventListener('change', async () => {
      if (input.value === 'video' && input.checked) {
        updateSettings({ bgType: 'video' });
        saveSettings();
        if (!applySettings) {
          const { applySettings: as } = await import('../../Settings.ts');
          applySettings = as;
        }
        applySettings();
        // Auto-load a random video if none is set
        if (!store.settings.videoBgUrl) {
          await loadNewVideo();
        }
        updateVideoUIExternal();
      } else if (input.checked) {
        // Clear video when switching to other types
        if (store.settings.videoBgUrl) {
          updateSettings({ videoBgUrl: null });
          saveSettings();
        }
        updateSettings({ bgType: input.value as 'preset' | 'unsplash' });
        saveSettings();
        if (!applySettings) {
          const { applySettings: as } = await import('../../Settings.ts');
          applySettings = as;
        }
        applySettings();
      }
    });
  });

  // Video blur control
  if (videoBlurInput) {
    videoBlurInput.value = String(store.settings.bgBlur || 0);
    videoBlurInput.addEventListener('input', async () => {
      const value = parseInt(videoBlurInput.value);
      updateSettings({ bgBlur: value });
      saveSettings();
      if (!applySettings) {
        const { applySettings: as } = await import('../../Settings.ts');
        applySettings = as;
      }
      applySettings();
    });
  }

  // Video brightness control
  if (videoBrightnessInput) {
    videoBrightnessInput.value = String(store.settings.bgBrightness ?? 100);
    videoBrightnessInput.addEventListener('input', async () => {
      const value = parseInt(videoBrightnessInput.value);
      updateSettings({ bgBrightness: value });
      saveSettings();
      if (!applySettings) {
        const { applySettings: as } = await import('../../Settings.ts');
        applySettings = as;
      }
      applySettings();
    });
  }

  // Update current video info
  updateVideoUIExternal();

  // Sync blur/brightness inputs with current values
  if (videoBlurInput) {
    videoBlurInput.value = String(store.settings.bgBlur || 0);
  }
  if (videoBrightnessInput) {
    videoBrightnessInput.value = String(store.settings.bgBrightness ?? 100);
  }

  // Initialize new video button
  initNewVideoButton();

  // Start video rotation check
  startVideoRotation();
}

/**
 * Load a new random video from the Kura collection
 */
export async function loadNewVideo(): Promise<void> {
  const video = await getRandomCollectionVideo();

  if (video) {
    updateSettings({
      videoBgUrl: video.url,
      videoBgAuthor: video.author,
      videoBgAuthorUrl: video.authorUrl,
      videoBgLastChange: Date.now(),
    });
    saveSettings();

    if (!applySettings) {
      const { applySettings: as } = await import('../../Settings.ts');
      applySettings = as;
    }
    applySettings();
    updateVideoUIExternal();
  }
}

/**
 * Initialize the "New Video" button
 */
function initNewVideoButton(): void {
  const newVideoBtn = document.getElementById('new-video-btn');

  if (newVideoBtn) {
    newVideoBtn.addEventListener('click', async () => {
      const originalContent = newVideoBtn.innerHTML;
      setHTML(newVideoBtn, '<span class="loading-spinner"></span>');
      (newVideoBtn as HTMLButtonElement).disabled = true;

      await loadNewVideo();

      setHTML(newVideoBtn, originalContent);
      (newVideoBtn as HTMLButtonElement).disabled = false;
    });
  }
}

/**
 * Start the video rotation interval (checks every minute, rotates every hour)
 */
export function startVideoRotation(): void {
  // Clear any existing interval
  if (videoRotationInterval) {
    clearInterval(videoRotationInterval);
  }

  // Check immediately on start if we need to rotate
  checkAndRotateVideo();

  // Check every minute if it's time to rotate
  videoRotationInterval = setInterval(() => {
    checkAndRotateVideo();
  }, 60 * 1000); // Check every minute
}

/**
 * Stop the video rotation interval
 */
export function stopVideoRotation(): void {
  if (videoRotationInterval) {
    clearInterval(videoRotationInterval);
    videoRotationInterval = null;
  }
}

/**
 * Check if it's time to rotate and load a new video if needed
 */
async function checkAndRotateVideo(): Promise<void> {
  // Only rotate if video background is enabled
  if (store.settings.bgType !== 'video') {
    return;
  }

  // Check if we should rotate based on the last change timestamp
  if (shouldRotateVideo(store.settings.videoBgLastChange)) {
    console.log('[Kura] Rotating video background...');
    await loadNewVideo();
  }
}

/**
 * Initialize video background on page load (auto-load from collection if needed)
 */
export async function initVideoBackgroundOnLoad(): Promise<void> {
  // Only apply if video background is the selected type
  if (store.settings.bgType !== 'video') {
    return;
  }

  // If no video is set or it's time to rotate, load a new one
  if (
    !store.settings.videoBgUrl ||
    shouldRotateVideo(store.settings.videoBgLastChange)
  ) {
    await loadNewVideo();
  }

  // Start the rotation interval
  startVideoRotation();
}
