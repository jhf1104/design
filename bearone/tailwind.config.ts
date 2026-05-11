import type { Config } from 'tailwindcss'
import daisyui from 'daisyui'

export default {
  content: [
    './components/**/*.{js,vue,ts}',
    './layouts/**/*.vue',
    './pages/**/*.vue',
    './composables/**/*.{js,ts}',
    './plugins/**/*.{js,ts}',
    './app.vue',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', '"PingFang SC"', '"Microsoft YaHei"', 'sans-serif'],
      },
    },
  },
  plugins: [daisyui],
  daisyui: {
    themes: [
      {
        bearone: {
          'primary': '#1a1a1a',
          'primary-content': '#ffffff',
          'secondary': '#f3d51b',
          'secondary-content': '#1a1a1a',
          'accent': '#5f725e',
          'accent-content': '#ffffff',
          'neutral': '#2a2a2a',
          'neutral-content': '#fafafa',
          'base-100': '#ffffff',
          'base-200': '#f8f6f2',
          'base-300': '#eae6df',
          'base-content': '#1a1a1a',
          'info': '#5d7488',
          'success': '#5f725e',
          'warning': '#f3d51b',
          'error': '#9b5b4c',
        },
      },
      'dark',
    ],
    defaultTheme: 'bearone',
  },
} satisfies Config
