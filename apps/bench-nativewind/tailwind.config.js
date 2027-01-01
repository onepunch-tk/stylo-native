// Benchmark theme tokens (same light/dark values as apps/benchmark). Dark switching uses darkMode: 'class' (manual switching via setColorScheme requirement).
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: { DEFAULT: '#ffffff', dark: '#000000' },
        fg: { DEFAULT: '#111111', dark: '#eeeeee' },
        accent: { DEFAULT: '#0066ff', dark: '#66aaff' },
        card: { DEFAULT: '#f2f2f2', dark: '#1e1e1e' },
      },
      spacing: { sm: '4px', md: '8px', lg: '16px' },
      borderRadius: { sm: '4px', md: '12px' },
    },
  },
  plugins: [],
};
