import { store } from '../state/store.ts';
import type { CachedQuote } from '../types/index.ts';

const CACHE_KEY = 'daily_quote';
const ZENQUOTES_URL = 'https://zenquotes.io/api/today';

interface FetchedQuote {
  content: string;
  author: string;
}

// Local quotes collection for fallback and variety
const LOCAL_QUOTES: FetchedQuote[] = [
  {
    content: 'The only way to do great work is to love what you do.',
    author: 'Steve Jobs',
  },
  {
    content: 'Innovation distinguishes between a leader and a follower.',
    author: 'Steve Jobs',
  },
  { content: 'Stay hungry, stay foolish.', author: 'Steve Jobs' },
  {
    content:
      'The future belongs to those who believe in the beauty of their dreams.',
    author: 'Eleanor Roosevelt',
  },
  {
    content:
      'It is during our darkest moments that we must focus to see the light.',
    author: 'Aristotle',
  },
  {
    content: 'The only impossible journey is the one you never begin.',
    author: 'Tony Robbins',
  },
  {
    content:
      'Success is not final, failure is not fatal: it is the courage to continue that counts.',
    author: 'Winston Churchill',
  },
  {
    content: "Believe you can and you're halfway there.",
    author: 'Theodore Roosevelt',
  },
  {
    content:
      'The best time to plant a tree was 20 years ago. The second best time is now.',
    author: 'Chinese Proverb',
  },
  {
    content: "Your time is limited, don't waste it living someone else's life.",
    author: 'Steve Jobs',
  },
  {
    content:
      'The only limit to our realization of tomorrow is our doubts of today.',
    author: 'Franklin D. Roosevelt',
  },
  {
    content: 'Do what you can, with what you have, where you are.',
    author: 'Theodore Roosevelt',
  },
  {
    content: "Everything you've ever wanted is on the other side of fear.",
    author: 'George Addair',
  },
  {
    content:
      'Success usually comes to those who are too busy to be looking for it.',
    author: 'Henry David Thoreau',
  },
  {
    content: "Don't be afraid to give up the good to go for the great.",
    author: 'John D. Rockefeller',
  },
  {
    content: 'I find that the harder I work, the more luck I seem to have.',
    author: 'Thomas Jefferson',
  },
  {
    content: 'The way to get started is to quit talking and begin doing.',
    author: 'Walt Disney',
  },
  {
    content:
      'If you really look closely, most overnight successes took a long time.',
    author: 'Steve Jobs',
  },
  {
    content: 'The secret of getting ahead is getting started.',
    author: 'Mark Twain',
  },
  {
    content: "It's not whether you get knocked down, it's whether you get up.",
    author: 'Vince Lombardi',
  },
  {
    content: 'The mind is everything. What you think you become.',
    author: 'Buddha',
  },
  {
    content: 'Strive not to be a success, but rather to be of value.',
    author: 'Albert Einstein',
  },
  { content: 'The best revenge is massive success.', author: 'Frank Sinatra' },
  {
    content: "Opportunities don't happen. You create them.",
    author: 'Chris Grosser',
  },
  {
    content: "I have not failed. I've just found 10,000 ways that won't work.",
    author: 'Thomas Edison',
  },
  {
    content: 'A person who never made a mistake never tried anything new.',
    author: 'Albert Einstein',
  },
  {
    content:
      'The only person you are destined to become is the person you decide to be.',
    author: 'Ralph Waldo Emerson',
  },
  {
    content:
      'Go confidently in the direction of your dreams. Live the life you have imagined.',
    author: 'Henry David Thoreau',
  },
  {
    content: 'When I let go of what I am, I become what I might be.',
    author: 'Lao Tzu',
  },
  {
    content:
      'The greatest glory in living lies not in never falling, but in rising every time we fall.',
    author: 'Nelson Mandela',
  },
  {
    content: "Life is what happens when you're busy making other plans.",
    author: 'John Lennon',
  },
  { content: 'The purpose of our lives is to be happy.', author: 'Dalai Lama' },
  { content: 'Get busy living or get busy dying.', author: 'Stephen King' },
  {
    content: 'You only live once, but if you do it right, once is enough.',
    author: 'Mae West',
  },
  {
    content:
      "Many of life's failures are people who did not realize how close they were to success when they gave up.",
    author: 'Thomas Edison',
  },
  {
    content:
      'If you want to live a happy life, tie it to a goal, not to people or things.',
    author: 'Albert Einstein',
  },
  {
    content:
      'Never let the fear of striking out keep you from playing the game.',
    author: 'Babe Ruth',
  },
  {
    content:
      "Money and success don't change people; they merely amplify what is already there.",
    author: 'Will Smith',
  },
  {
    content: 'Not how long, but how well you have lived is the main thing.',
    author: 'Seneca',
  },
  {
    content:
      "In the end, it's not the years in your life that count. It's the life in your years.",
    author: 'Abraham Lincoln',
  },
  { content: 'The unexamined life is not worth living.', author: 'Socrates' },
  { content: 'Turn your wounds into wisdom.', author: 'Oprah Winfrey' },
  {
    content:
      'The way I see it, if you want the rainbow, you gotta put up with the rain.',
    author: 'Dolly Parton',
  },
  {
    content:
      'Do not go where the path may lead, go instead where there is no path and leave a trail.',
    author: 'Ralph Waldo Emerson',
  },
  {
    content: "You miss 100% of the shots you don't take.",
    author: 'Wayne Gretzky',
  },
  {
    content: "Whether you think you can or you think you can't, you're right.",
    author: 'Henry Ford',
  },
  {
    content:
      'The best and most beautiful things in the world cannot be seen or even touched — they must be felt with the heart.',
    author: 'Helen Keller',
  },
  {
    content:
      'It is better to be hated for what you are than to be loved for what you are not.',
    author: 'André Gide',
  },
  {
    content: 'The only thing we have to fear is fear itself.',
    author: 'Franklin D. Roosevelt',
  },
  { content: 'Dream big and dare to fail.', author: 'Norman Vaughan' },
  { content: 'You become what you believe.', author: 'Oprah Winfrey' },
  {
    content:
      "The question isn't who is going to let me; it's who is going to stop me.",
    author: 'Ayn Rand',
  },
  {
    content:
      'The two most important days in your life are the day you are born and the day you find out why.',
    author: 'Mark Twain',
  },
  {
    content:
      'Whatever the mind of man can conceive and believe, it can achieve.',
    author: 'Napoleon Hill',
  },
  {
    content:
      'First, have a definite, clear practical ideal; a goal, an objective.',
    author: 'Aristotle',
  },
  {
    content:
      "Twenty years from now you will be more disappointed by the things that you didn't do than by the ones you did do.",
    author: 'Mark Twain',
  },
  {
    content:
      'Education is the most powerful weapon which you can use to change the world.',
    author: 'Nelson Mandela',
  },
  { content: 'An unexamined life is not worth living.', author: 'Socrates' },
  {
    content: 'It does not matter how slowly you go as long as you do not stop.',
    author: 'Confucius',
  },
  {
    content: 'Everything has beauty, but not everyone sees it.',
    author: 'Confucius',
  },
  {
    content: 'Life is really simple, but we insist on making it complicated.',
    author: 'Confucius',
  },
  {
    content: 'Simplicity is the ultimate sophistication.',
    author: 'Leonardo da Vinci',
  },
  {
    content: 'The noblest pleasure is the joy of understanding.',
    author: 'Leonardo da Vinci',
  },
  { content: 'Where there is love there is life.', author: 'Mahatma Gandhi' },
  {
    content: 'Be the change that you wish to see in the world.',
    author: 'Mahatma Gandhi',
  },
  {
    content:
      'Live as if you were to die tomorrow. Learn as if you were to live forever.',
    author: 'Mahatma Gandhi',
  },
  {
    content:
      'Happiness is not something ready made. It comes from your own actions.',
    author: 'Dalai Lama',
  },
  {
    content: 'If you judge people, you have no time to love them.',
    author: 'Mother Teresa',
  },
  {
    content:
      'Spread love everywhere you go. Let no one ever come to you without leaving happier.',
    author: 'Mother Teresa',
  },
  {
    content: 'The greatest wealth is to live content with little.',
    author: 'Plato',
  },
  {
    content:
      'We can easily forgive a child who is afraid of the dark; the real tragedy of life is when men are afraid of the light.',
    author: 'Plato',
  },
  {
    content: 'Knowing yourself is the beginning of all wisdom.',
    author: 'Aristotle',
  },
  { content: 'Happiness depends upon ourselves.', author: 'Aristotle' },
  { content: 'Quality is not an act, it is a habit.', author: 'Aristotle' },
  {
    content: 'There is nothing permanent except change.',
    author: 'Heraclitus',
  },
  {
    content:
      "No man ever steps in the same river twice, for it's not the same river and he's not the same man.",
    author: 'Heraclitus',
  },
  {
    content: 'The only true wisdom is in knowing you know nothing.',
    author: 'Socrates',
  },
  { content: 'To find yourself, think for yourself.', author: 'Socrates' },
  {
    content:
      "In three words I can sum up everything I've learned about life: it goes on.",
    author: 'Robert Frost',
  },
  {
    content:
      'Two roads diverged in a wood, and I took the one less traveled by, and that has made all the difference.',
    author: 'Robert Frost',
  },
  {
    content:
      'What lies behind us and what lies before us are tiny matters compared to what lies within us.',
    author: 'Ralph Waldo Emerson',
  },
  {
    content:
      'To be yourself in a world that is constantly trying to make you something else is the greatest accomplishment.',
    author: 'Ralph Waldo Emerson',
  },
  {
    content: 'Life is either a daring adventure or nothing at all.',
    author: 'Helen Keller',
  },
  {
    content:
      'Keep your face always toward the sunshine—and shadows will fall behind you.',
    author: 'Walt Whitman',
  },
  {
    content:
      'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
    author: 'Aristotle',
  },
  {
    content: 'The only way to have a friend is to be one.',
    author: 'Ralph Waldo Emerson',
  },
  { content: 'What we think, we become.', author: 'Buddha' },
  {
    content: 'Peace comes from within. Do not seek it without.',
    author: 'Buddha',
  },
  {
    content:
      'Yesterday is history, tomorrow is a mystery, today is a gift of God, which is why we call it the present.',
    author: 'Bill Keane',
  },
  {
    content: 'Be yourself; everyone else is already taken.',
    author: 'Oscar Wilde',
  },
  {
    content:
      'To live is the rarest thing in the world. Most people exist, that is all.',
    author: 'Oscar Wilde',
  },
  {
    content: 'Always forgive your enemies; nothing annoys them so much.',
    author: 'Oscar Wilde',
  },
  {
    content: 'I can resist everything except temptation.',
    author: 'Oscar Wilde',
  },
];

// Get a deterministic random quote based on the date
function getDailyQuoteFromLocal(): FetchedQuote {
  const today = new Date();
  // Create a seed from the date (year * 10000 + month * 100 + day)
  const seed =
    today.getFullYear() * 10000 +
    (today.getMonth() + 1) * 100 +
    today.getDate();
  // Use the seed to pick a quote (deterministic for the same day)
  const index = seed % LOCAL_QUOTES.length;
  return LOCAL_QUOTES[index];
}

async function fetchFromZenQuotes(): Promise<FetchedQuote | null> {
  try {
    const response = await fetch(ZENQUOTES_URL);
    if (!response.ok) return null;
    const data = await response.json();
    if (!Array.isArray(data) || !data[0]?.q || !data[0]?.a) return null;
    return { content: data[0].q, author: data[0].a };
  } catch {
    return null;
  }
}

export async function fetchDailyQuote(): Promise<FetchedQuote> {
  const today = new Date().toDateString();

  // Check cache
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const data: CachedQuote = JSON.parse(cached);
      if (data.date === today) {
        return data.quote;
      }
    }
  } catch (e) {
    console.error('Error reading quote cache:', e);
  }

  // Try ZenQuotes API first, fall back to local collection
  const quote = (await fetchFromZenQuotes()) ?? getDailyQuoteFromLocal();

  // Cache it
  localStorage.setItem(
    CACHE_KEY,
    JSON.stringify({ date: today, quote })
  );

  return quote;
}

export async function updateQuoteDisplay(): Promise<void> {
  if (!store.settings.showQuotes) {
    const container = document.getElementById('quote-container');
    if (container) container.classList.add('hidden');
    return;
  }

  const quote = await fetchDailyQuote();

  const container = document.getElementById('quote-container');
  const textEl = document.getElementById('quote-text');
  const authorEl = document.getElementById('quote-author');

  if (container && textEl && authorEl) {
    textEl.textContent = `"${quote.content}"`;
    authorEl.textContent = `- ${quote.author}`;
    container.classList.remove('hidden');
  }
}
