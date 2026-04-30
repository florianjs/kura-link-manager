import { store, updateSettings } from '../state/store.ts';
import { saveSettings } from '../services/storage.ts';
import { updateDateTime } from './Header.ts';
import { getRandomCollectionVideo } from '../services/pexelsService.ts';

let onboardingCompleted = false;
let currentStep = 1;

export function checkOnboarding(): void {
  // Skip if onboarding was already completed this session
  if (onboardingCompleted) {
    console.log('Onboarding already completed this session, skipping.');
    return;
  }

  // Check if userName is set in settings
  console.log(
    'Checking onboarding. Full settings:',
    JSON.stringify(store.settings, null, 2)
  );
  console.log('UserName value:', store.settings.userName);

  if (!store.settings.userName) {
    console.log('UserName missing, triggering onboarding.');
    showOnboarding();
  } else {
    console.log('UserName found, skipping onboarding.');
  }
}

async function loadOnboardingVideo(): Promise<void> {
  const videoElement = document.getElementById(
    'onboarding-video-bg'
  ) as HTMLVideoElement | null;
  if (!videoElement) return;

  try {
    const video = await getRandomCollectionVideo();
    if (video) {
      videoElement.src = video.url;
      videoElement.load();
    }
  } catch (error) {
    console.error('Failed to load onboarding video:', error);
  }
}

function showOnboarding(): void {
  const overlay = document.getElementById('onboarding-overlay');
  const input = document.getElementById(
    'onboarding-name-input'
  ) as HTMLInputElement | null;
  const step1 = document.getElementById('onboarding-step-1');
  const step2 = document.getElementById('onboarding-step-2');
  const doneBtn = document.getElementById('onboarding-done-btn');

  if (overlay && input && step1 && step2) {
    console.log('Showing onboarding overlay');
    currentStep = 1;
    step1.style.display = 'block';
    step2.style.display = 'none';

    // Show overlay immediately (no fade-in to avoid seeing page behind)
    overlay.classList.remove('hidden');

    // Load the background video
    loadOnboardingVideo();

    input.focus();

    // Remove existing listeners by cloning input
    const newInput = input.cloneNode(true) as HTMLInputElement;
    input.parentNode?.replaceChild(newInput, input);
    newInput.focus();

    const handleEnter = async (e: KeyboardEvent): Promise<void> => {
      if (e.key === 'Enter' && currentStep === 1) {
        e.preventDefault();
        e.stopPropagation();
        const name = newInput.value.trim();
        if (name) {
          newInput.removeEventListener('keydown', handleEnter);
          console.log('Onboarding Enter pressed');
          await saveUserName(name);
          showStep2();
        }
      }
    };

    newInput.addEventListener('keydown', handleEnter);

    // Handle done button click and hover
    if (doneBtn) {
      const newDoneBtn = doneBtn.cloneNode(true) as HTMLButtonElement;
      doneBtn.parentNode?.replaceChild(newDoneBtn, doneBtn);

      newDoneBtn.addEventListener('click', () => {
        completeOnboarding();
      });

      // Add hover effects via event listeners (CSP compliant)
      newDoneBtn.addEventListener('mouseover', () => {
        newDoneBtn.style.background = 'rgba(255, 255, 255, 0.25)';
      });
      newDoneBtn.addEventListener('mouseout', () => {
        newDoneBtn.style.background = 'rgba(255, 255, 255, 0.15)';
      });
    }
  }
}

async function saveUserName(name: string): Promise<void> {
  console.log('Saving user name:', name);

  // Save name to settings
  updateSettings({ userName: name });
  await saveSettings();
  console.log('Settings saved with userName');

  // Update header greeting immediately
  updateDateTime();
}

function showStep2(): void {
  currentStep = 2;
  const step1 = document.getElementById('onboarding-step-1');
  const step2 = document.getElementById('onboarding-step-2');
  const userNameSpan = document.getElementById('onboarding-user-name');

  // Update the user name in step 2 title
  if (userNameSpan && store.settings.userName) {
    userNameSpan.textContent = store.settings.userName;
  }

  if (step1 && step2) {
    // Fade out step 1
    step1.style.transition = 'opacity 0.3s ease';
    step1.style.opacity = '0';

    setTimeout(() => {
      step1.style.display = 'none';
      step2.style.display = 'block';
      step2.style.opacity = '0';
      step2.style.transition = 'opacity 0.3s ease';

      // Force reflow
      step2.offsetHeight;

      step2.style.opacity = '1';
    }, 300);
  }
}

function completeOnboarding(): void {
  console.log('Completing onboarding');
  onboardingCompleted = true;
  const overlay = document.getElementById('onboarding-overlay');
  const videoElement = document.getElementById(
    'onboarding-video-bg'
  ) as HTMLVideoElement | null;

  // Hide overlay with fade out
  if (overlay) {
    overlay.style.transition = 'opacity 0.6s ease-out';
    overlay.style.opacity = '0';
    setTimeout(() => {
      overlay.classList.add('hidden');
      overlay.style.opacity = '';
      overlay.style.transition = '';
      // Stop and clean up the video
      if (videoElement) {
        videoElement.pause();
        videoElement.src = '';
      }
    }, 600);
  }
}
