/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        canvas: '#F6F9F8',
        ink: '#14313A',
        teal: {
          50: '#EFF8F6',
          100: '#D9EFEA',
          200: '#B5E2D9',
          300: '#84CFC0',
          400: '#4FB5A2',
          500: '#2E9B87',
          600: '#217C6C',
          700: '#1B6357',
          800: '#174F46',
          900: '#13413A',
        },
        sea: {
          50: '#EEF5FB',
          100: '#D8E8F6',
          200: '#B3D2EC',
          500: '#3B82B8',
          600: '#2D6B9B',
          700: '#245680',
        },
        mint: '#E6F4EF',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(20,49,58,0.04), 0 6px 24px -8px rgba(20,49,58,0.08)',
        card: '0 1px 3px rgba(20,49,58,0.05), 0 10px 30px -12px rgba(20,49,58,0.09)',
      },
    },
  },
  plugins: [],
}
