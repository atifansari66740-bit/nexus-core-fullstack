/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
      },
      colors: {
        nexus: {
          bg: '#080b12',
          sidebar: '#0c111a',
          panel: '#101620',
          raised: '#151e2a',
          border: '#273142',
          text: '#edf3fc',
          muted: '#8b9ab0',
          accent: '#53e5c2',
          blue: '#7c9cff',
          purple: '#b49aff',
          amber: '#e7b86c',
          danger: '#ff7f91',
        },
      },
    },
  },
  plugins: [],
};
