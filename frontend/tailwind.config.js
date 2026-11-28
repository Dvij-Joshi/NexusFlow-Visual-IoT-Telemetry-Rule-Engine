/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: { 950: '#171616', 900: '#30211d', 800: '#493026', 700: '#684736', 600: '#82614e', 500: '#ba9b81', 400: '#d1b99d', 300: '#e2cfb1', 200: '#f2dfbe', 100: '#fff2d8' },
        cyan: { 950: '#45251b', 900: '#61351f', 800: '#814b28', 700: '#9c6939', 600: '#bd8a45', 500: '#e5bd72', 400: '#fee7a6', 300: '#ffedb9', 200: '#fff2cd', 100: '#fff6db' },
        brand: {
          50: '#ecfeff',
          100: '#cffafe',
          500: '#06b6d4',
          600: '#0891b2',
          700: '#0e7490',
        }
      },
      fontFamily: {
        sans: ['Rethink Sans', 'Arial', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      }
    },
  },
  plugins: [],
}
