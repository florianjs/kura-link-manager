import type { Config } from 'tailwindcss';

export default {
  content: ['./*.{html,ts}', './js/**/*.ts'],
  theme: {
    extend: {
      borderRadius: {
        sm: '12px',
        md: '16px',
        lg: '24px',
        xl: '32px',
      },
      transitionTimingFunction: {
        bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  plugins: [],
} satisfies Config;
