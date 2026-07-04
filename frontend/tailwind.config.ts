import type { Config } from 'tailwindcss'
import { fontFamily } from 'tailwindcss/defaultTheme'

const config: Config = {
  darkMode: ['class'],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './video-editor/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-alakhbar)', ...fontFamily.sans],
        display: ['var(--font-alakhbar)', ...fontFamily.sans],
        arabic: ['var(--font-aljazeera)', 'var(--font-alakhbar)', 'serif'],
      },
      colors: {
        /* Background layers — sourced from the unified CSS vars (light + dark) */
        bg: {
          0: 'var(--bg-0)',
          1: 'var(--bg-1)',
          2: 'var(--bg-2)',
          3: 'var(--bg-3)',
          4: 'var(--bg-4)',
        },
        /* Borders */
        border: {
          subtle:  'var(--border-subtle)',
          DEFAULT: 'var(--border-default)',
          active:  'var(--border-active)',
          focus:   'var(--accent-glow)',
        },
        /* Text */
        text: {
          primary:   'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted:     'var(--text-muted)',
        },
        /* Status */
        success: '#22C55E',
        warning: '#F59E0B',
        danger:  '#EF4444',
        info:    '#3B82F6',

        /* ── shadcn semantic tokens (used by the ported video editor; values
           come from CSS vars scoped under .ve-scope, see editor-theme.css) ── */
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        card: { DEFAULT: 'var(--card)', foreground: 'var(--card-foreground)' },
        popover: { DEFAULT: 'var(--popover)', foreground: 'var(--popover-foreground)' },
        primary: { DEFAULT: 'var(--primary)', foreground: 'var(--primary-foreground)' },
        secondary: { DEFAULT: 'var(--secondary)', foreground: 'var(--secondary-foreground)' },
        muted: { DEFAULT: 'var(--muted)', foreground: 'var(--muted-foreground)' },
        // `accent` is unused by the platform's own classes (verified), so it is
        // repurposed here for the editor's shadcn accent token.
        accent: { DEFAULT: 'var(--accent)', foreground: 'var(--accent-foreground)' },
        destructive: { DEFAULT: 'var(--destructive)', foreground: 'var(--destructive-foreground)' },
        input: 'var(--input)',
        ring: 'var(--ring)',
        sidebar: {
          DEFAULT: 'var(--sidebar)',
          foreground: 'var(--sidebar-foreground)',
          primary: 'var(--sidebar-primary)',
          'primary-foreground': 'var(--sidebar-primary-foreground)',
          accent: 'var(--sidebar-accent)',
          'accent-foreground': 'var(--sidebar-accent-foreground)',
          border: 'var(--sidebar-border)',
          ring: 'var(--sidebar-ring)',
        },
        chart: {
          1: 'var(--chart-1)', 2: 'var(--chart-2)', 3: 'var(--chart-3)',
          4: 'var(--chart-4)', 5: 'var(--chart-5)',
        },
      },
      borderRadius: {
        xs:   '4px',
        sm:   '6px',
        md:   '10px',
        lg:   '14px',
        xl:   '18px',
        '2xl':'24px',
        '3xl':'32px',
      },
      boxShadow: {
        card:     '0 1px 3px rgba(0,0,0,0.5), 0 2px 8px rgba(0,0,0,0.3)',
        elevated: '0 4px 16px rgba(0,0,0,0.5), 0 8px 32px rgba(0,0,0,0.3)',
        /* legacy `gold` keys retained for compatibility, remapped to brand glow */
        gold:     '0 0 32px var(--accent-glow)',
        'gold-sm':'0 0 16px var(--accent-glow)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(16px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition:  '200% 0' },
        },
        'pulse-gold': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(63,155,208,0)' },
          '50%':      { boxShadow: '0 0 0 6px rgba(63,155,208,0.15)' },
        },
        /* reactbits StarBorder — orbiting star highlights */
        'star-movement-bottom': {
          '0%':   { transform: 'translate(0%, 0%)',    opacity: '1' },
          '100%': { transform: 'translate(-100%, 0%)', opacity: '0' },
        },
        'star-movement-top': {
          '0%':   { transform: 'translate(0%, 0%)',   opacity: '1' },
          '100%': { transform: 'translate(100%, 0%)', opacity: '0' },
        },
      },
      animation: {
        'fade-in':   'fade-in 0.4s ease forwards',
        'slide-up':  'slide-up 0.4s ease forwards',
        shimmer:     'shimmer 1.5s infinite',
        'pulse-gold':'pulse-gold 2s ease infinite',
        'star-movement-bottom': 'star-movement-bottom linear infinite alternate',
        'star-movement-top':    'star-movement-top linear infinite alternate',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}

export default config
