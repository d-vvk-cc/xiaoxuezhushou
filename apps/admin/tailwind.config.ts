import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // 对齐 Phase 4 视觉语言 tokens
        brand: {
          DEFAULT: '#3E7BFA',
          50: '#EEF4FF',
          100: '#DCE9FF',
          600: '#2463E8',
        },
        ink: {
          DEFAULT: '#0F172A',
          muted: '#64748B',
        },
        surface: '#FFFFFF',
        bg: '#F6F7FB',
        danger: '#E5484D',
      },
      borderRadius: {
        md: '12px',
        lg: '16px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,23,42,0.05)',
      },
    },
  },
  plugins: [],
};

export default config;
