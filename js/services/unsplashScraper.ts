import type { UnsplashImage } from '../types/index.ts';

/**
 * Scrapes image URLs from an Unsplash collection page.
 * Note: This relies on the page structure of Unsplash, which may change.
 * It's a workaround since the Source API is deprecated and we don't have an API key.
 */
export async function fetchCollectionImages(
  collectionUrl: string
): Promise<UnsplashImage[]> {
  try {
    // Validate URL
    if (!collectionUrl.includes('unsplash.com/collections/')) {
      throw new Error('Invalid Unsplash Collection URL');
    }

    const response = await fetch(collectionUrl);
    if (!response.ok) {
      throw new Error(`Failed to fetch collection: ${response.statusText}`);
    }

    const html = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    // Strategy 1: Look for JSON data in script tags (often Next.js/React hydration data)
    // Unsplash often puts data in a script tag with type="application/ld+json" or similar.
    // However, image lists might be dynamically loaded.
    // Let's try simple DOM scraping first as it's often more robust to minor framework changes if selectors are generic.

    const images: UnsplashImage[] = [];

    // Select all figures or image containers.
    // Unsplash structure typically uses distinct classes, but generic scraping is safer.
    // Look for images that look like photos (not avatars).
    
    // Select images that have a large width/height or specific Unsplash URL pattern.
    const imgElements = doc.querySelectorAll('img');
    
    imgElements.forEach((img) => {
      const src = img.src;
      const alt = img.alt || '';
      
      // Filter out small icons, tracking pixels, and profile images
      if (
        src.includes('images.unsplash.com/photo-') && 
        !src.includes('profile') &&
        !src.includes('placeholder')
      ) {
        // Clean URL params to get a base high-res version
        const baseUrl = src.split('?')[0];
        // Re-construct with desired params for wallpaper quality
        const wallpaperUrl = `${baseUrl}?q=80&w=2560&auto=format&fit=crop`;

        // Try to find author name from alt text or nearby elements if possible
        // Consistently Unsplash alt text is often "Description" or empty.
        // We might not get the author easily from just the IMG tag.
        // For now, use a generic attribution or try to scrape it if close by.
        
        let author = 'Unsplash Photographer';
        let profile = 'https://unsplash.com';

        // Check for sibling or parent elements containing author info? 
        // This is flaky. Let's stick to getting the image first.
        
        // Avoid duplicates
        if (!images.some(i => i.url === wallpaperUrl)) {
             images.push({
                url: wallpaperUrl,
                author: author, // Placeholder, difficult to scrape reliably without complex selectors
                profile: profile
            });
        }
      }
    });

    if (images.length === 0) {
        throw new Error('No images found in collection. The collection might be empty or the page structure changed.');
    }

    // Limit to reasonable amount
    return images.slice(0, 30);

  } catch (error) {
    console.error('Unsplash Scrape Error:', error);
    throw error;
  }
}
