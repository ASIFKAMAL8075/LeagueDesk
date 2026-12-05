/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        kpl: {
          bg: '#080B10',
          secondary: '#111722',
          card: '#151D29',
          'card-hover': '#1A2433',
          accent: '#B7F34A',
          'accent-dim': '#95CB32',
          text: '#FFFFFF',
          muted: '#9CA3AF',
          border: '#263142',
          danger: '#EF4444',
          warning: '#F59E0B',
          info: '#38BDF8',
        },
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '8px',
        lg: '10px',
      },
    },
  },
  plugins: [],
};
