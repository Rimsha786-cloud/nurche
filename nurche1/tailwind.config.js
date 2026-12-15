/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f1f4fb',
          100: '#e1e7f5',
          200: '#c3cfeb',
          300: '#97a9d8',
          400: '#6480c2',
          500: '#425fa8',
          600: '#33498c',
          700: '#2b3c73',
          800: '#243262',
          900: '#17234a',
          950: '#0f1830',
        },
      },
      boxShadow: {
        lift: '0 10px 30px -12px rgba(15, 24, 48, 0.25)',
      },
    },
  },
  plugins: [],
}