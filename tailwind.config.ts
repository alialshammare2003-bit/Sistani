import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          'Segoe UI',
          'Noto Sans Arabic',
          'Dubai',
          'Tahoma',
          'system-ui',
          'sans-serif',
        ],
        naskh: ['Noto Naskh Arabic', 'Amiri', 'Traditional Arabic', 'serif'],
      },
      colors: {
        sand: {
          50: '#fbf9f4',
          100: '#f5f1e6',
          200: '#e9e1cd',
          300: '#dbcfae',
        },
        emerald: {
          950: '#022c22',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16, 40, 33, 0.04), 0 8px 24px -12px rgba(16, 40, 33, 0.18)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.25s ease-out both',
      },
    },
  },
  plugins: [],
};

export default config;
