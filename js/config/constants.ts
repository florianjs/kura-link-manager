import type { UnsplashImage, Quote } from '../types/index.ts';

export const PRESETS: string[] = [
  'bg-preset-1',
  'bg-preset-2',
  'bg-preset-3',
  'bg-preset-4',
  'bg-preset-5',
  'bg-preset-6',
];

export const DEFAULT_UNSPLASH_COLLECTION = 'https://unsplash.com/collections/5cXjRvCNESo/background';

// Fallback used when the dynamic collection fetch fails
export const UNSPLASH_IMAGES: UnsplashImage[] = [
  { url: 'https://images.unsplash.com/photo-1599496507927-9056debd0f0a?q=80&w=2560&auto=format&fit=crop', author: 'Peter Olexa', profile: 'https://unsplash.com/@deeezyfree' },
  { url: 'https://images.unsplash.com/photo-1592288801240-7b18bb06e94f?q=80&w=2560&auto=format&fit=crop', author: 'Justin Clark', profile: 'https://unsplash.com/@imjustintime' },
  { url: 'https://images.unsplash.com/photo-1533358122925-6eb2658855bb?q=80&w=2560&auto=format&fit=crop', author: 'Nattu Adnan', profile: 'https://unsplash.com/@reallynattu' },
  { url: 'https://images.unsplash.com/photo-1615729947596-a598e5de0ab3?q=80&w=2560&auto=format&fit=crop', author: 'Daniela Kokina', profile: 'https://unsplash.com/@danielakokina' },
  { url: 'https://images.unsplash.com/photo-1541623089466-8e777dd05d70?q=80&w=2560&auto=format&fit=crop', author: 'Unsplash', profile: 'https://unsplash.com/photos/zjyP-UYI-ko' },
  { url: 'https://images.unsplash.com/photo-1513496497-82958929944d?q=80&w=2560&auto=format&fit=crop', author: 'Malte Schmidt', profile: 'https://unsplash.com/@malteesimo' },
  { url: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?q=80&w=2560&auto=format&fit=crop', author: 'Pietro De Grandi', profile: 'https://unsplash.com/@peter_mc_greats' },
  { url: 'https://images.unsplash.com/photo-1568696691737-b81ace4027b9?q=80&w=2560&auto=format&fit=crop', author: 'Ameer Basheer', profile: 'https://unsplash.com/@24ameer' },
];

export const QUOTES: Quote[] = [
  {
    text: 'The happiness of your life depends upon the quality of your thoughts.',
    author: 'Marcus Aurelius',
  },
  {
    text: 'Waste no more time arguing about what a good man should be. Be one.',
    author: 'Marcus Aurelius',
  },
  {
    text: 'It is not death that a man should fear, but he should fear never beginning to live.',
    author: 'Marcus Aurelius',
  },
  {
    text: 'Man conquers the world by conquering himself.',
    author: 'Zeno of Citium',
  },
  {
    text: 'Difficulties strengthen the mind, as labor does the body.',
    author: 'Seneca',
  },
  {
    text: 'We suffer more often in imagination than in reality.',
    author: 'Seneca',
  },
  {
    text: 'He who fears death will never do anything worthy of a man who is alive.',
    author: 'Seneca',
  },
  {
    text: 'No man is free who is not master of himself.',
    author: 'Epictetus',
  },
  {
    text: 'First say to yourself what you would be; and then do what you have to do.',
    author: 'Epictetus',
  },
];
