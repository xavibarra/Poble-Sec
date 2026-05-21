/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          red: '#C0392B',
          yellow: '#F39C12',
          dark: '#1a1a2e',
          card: '#16213e',
        }
      }
    },
  },
  plugins: [],
}
