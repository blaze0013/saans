/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0A2A23',
        surface: '#FFFFFF',
        page: '#F6FAFB',
        sky: {
          100: '#C7E4F1',
          300: '#8BB0BF',
          500: '#4F88A7',
        },
        lime: {
          100: '#F1F7BC',
          400: '#D3FE8B',
        },
        'on-lime': '#0F2D00',
        terracotta: '#CA6C2B',
        olive: '#5A6B2A',
        aqi: {
          good: '#BFF26B',
          moderate: '#F2D56B',
          usg: '#E8923F',
          unhealthy: '#CA5A32',
          'very-unhealthy': '#8E3A5C',
          hazardous: '#5B1A2E',
        },
      },
      boxShadow: {
        card: '0 8px 24px rgba(10,42,35,0.12)',
        'card-hover': '0 16px 40px rgba(10,42,35,0.18), 0 4px 12px rgba(79,136,167,0.25)',
      },
      fontFamily: {
        sans: ['Outfit', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"DM Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
