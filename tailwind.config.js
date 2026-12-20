/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      fontSize: {
        'page-title': ['1.375rem', { lineHeight: '1.75rem', fontWeight: '600', letterSpacing: '-0.02em' }], // 22px/600
        'card-title': ['0.9375rem', { lineHeight: '1.375rem', fontWeight: '600', letterSpacing: '-0.01em' }], // 15px/600
        'kpi': ['1.5rem', { lineHeight: '2rem', fontWeight: '600', letterSpacing: '-0.025em' }], // 24px/600
        'body': ['0.875rem', { lineHeight: '1.375rem', fontWeight: '400' }], // 14px
        'label': ['0.75rem', { lineHeight: '1rem', fontWeight: '500' }], // 12px
        'label-md': ['0.8125rem', { lineHeight: '1.125rem', fontWeight: '500' }], // 13px
      },
      borderRadius: {
        card: '12px',
        control: '8px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(15 23 42 / 0.03)',
        popover: '0 8px 24px -4px rgb(15 23 42 / 0.08), 0 2px 6px -1px rgb(15 23 42 / 0.04)',
      },
      colors: {
        /* Semantic Design System Tokens (CSS Variable backed for light/dark) */
        canvas: 'var(--mb-canvas)',
        surface: {
          DEFAULT: 'var(--mb-surface)',
          subtle: 'var(--mb-surface-subtle)',
          hover: 'var(--mb-surface-hover)',
          sage: 'var(--mb-surface-sage)',
        },
        line: {
          DEFAULT: 'var(--mb-border)',
          strong: 'var(--mb-border-strong)',
        },
        ink: {
          DEFAULT: 'var(--mb-text)',
          muted: 'var(--mb-text-muted)',
          subtle: 'var(--mb-text-subtle)',
        },
        hero: 'var(--mb-hero)',
        sidebar: {
          DEFAULT: 'var(--mb-sidebar)',
          hover: 'var(--mb-sidebar-hover)',
          active: 'var(--mb-sidebar-active)',
          border: 'var(--mb-sidebar-border)',
          text: 'var(--mb-sidebar-text)',
          muted: 'var(--mb-sidebar-muted)',
        },
        accent: {
          DEFAULT: 'var(--mb-accent)',
          hover: 'var(--mb-accent-hover)',
          ink: 'var(--mb-accent-ink)',
          soft: 'var(--mb-accent-soft)',
        },
        status: {
          success: 'var(--mb-success)',
          'success-bg': 'var(--mb-success-bg)',
          'success-border': 'var(--mb-success-border)',
          danger: 'var(--mb-danger)',
          'danger-bg': 'var(--mb-danger-bg)',
          'danger-border': 'var(--mb-danger-border)',
          warning: 'var(--mb-warning)',
          'warning-bg': 'var(--mb-warning-bg)',
          'warning-border': 'var(--mb-warning-border)',
          info: 'var(--mb-info)',
          'info-bg': 'var(--mb-info-bg)',
          'info-border': 'var(--mb-info-border)',
          neutral: 'var(--mb-neutral)',
          'neutral-bg': 'var(--mb-neutral-bg)',
          'neutral-border': 'var(--mb-neutral-border)',
        },
        tint: {
          'lime-bg': 'var(--mb-tint-lime-bg)',
          'lime-fg': 'var(--mb-tint-lime-fg)',
          'green-bg': 'var(--mb-tint-green-bg)',
          'green-fg': 'var(--mb-tint-green-fg)',
          'blue-bg': 'var(--mb-tint-blue-bg)',
          'blue-fg': 'var(--mb-tint-blue-fg)',
          'orange-bg': 'var(--mb-tint-orange-bg)',
          'orange-fg': 'var(--mb-tint-orange-fg)',
          'red-bg': 'var(--mb-tint-red-bg)',
          'red-fg': 'var(--mb-tint-red-fg)',
          'grey-bg': 'var(--mb-tint-grey-bg)',
          'grey-fg': 'var(--mb-tint-grey-fg)',
          'violet-bg': 'var(--mb-tint-violet-bg)',
          'violet-fg': 'var(--mb-tint-violet-fg)',
        },
        chart: {
          sales: 'var(--mb-chart-sales)',
          'sales-fill': 'var(--mb-chart-sales-fill)',
          purchase: 'var(--mb-chart-purchase)',
          grid: 'var(--mb-chart-grid)',
          cat1: 'var(--mb-chart-cat-1)',
          cat2: 'var(--mb-chart-cat-2)',
          cat3: 'var(--mb-chart-cat-3)',
          cat4: 'var(--mb-chart-cat-4)',
          cat5: 'var(--mb-chart-cat-5)',
        },
        map: {
          bg: 'var(--mb-map-bg)',
          block: 'var(--mb-map-block)',
          road: 'var(--mb-map-road)',
          park: 'var(--mb-map-park)',
          water: 'var(--mb-map-water)',
          pin: 'var(--mb-map-pin)',
          'pin-closed': 'var(--mb-map-pin-closed)',
          you: 'var(--mb-map-you)',
        },

        /* Remapped Legacy Palettes for Seamless Cross-App Cohesion */
        brand: {
          50: '#F2FBE4',
          100: '#E5F7C6',
          200: '#D6F39E',
          300: '#C6F24E',
          400: '#B5E43A',
          500: '#12493F',
          600: '#0B3B36',
          700: '#0B2E2A',
          800: '#092623',
          900: '#071F1C',
          950: '#041412',
        },
        pharmacy: {
          50: '#ECFDF3',
          100: '#D1FADF',
          500: '#16A34A',
          600: '#15803D',
          700: '#166534',
        },
        sand: {
          50: 'var(--mb-canvas)',
          100: 'var(--mb-surface-subtle)',
          200: 'var(--mb-border)',
          300: 'var(--mb-border)',
          400: 'var(--mb-border-strong)',
        },
        pine: {
          50: '#ECF5F2',
          100: '#D5E9E2',
          500: '#185A4E',
          600: '#134436',
          700: '#0B3B36',
          800: '#0B2E2A',
          900: '#082420',
        },
      },
      transitionDuration: {
        ui: '180ms',
      },
    },
  },
  plugins: [],
};
