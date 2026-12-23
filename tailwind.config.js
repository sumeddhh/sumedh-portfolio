/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      page: 'var(--page)',
      surface: 'var(--surface)',
      ink: 'var(--ink)',
      muted: 'var(--muted)',
      accent: 'var(--accent)',
      line: 'var(--line)',
      danger: 'var(--danger)',
    },
    fontFamily: {
      sans: ['"Hanken Grotesk Variable"', 'system-ui', 'sans-serif'],
      hand: ['"Gochi Hand"', 'cursive'],
      mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
    },
    extend: {
      maxWidth: { page: '104rem' },
      letterSpacing: { display: '-0.03em' },
    },
  },
}
