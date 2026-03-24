/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        silkscreen: ['Silkscreen', 'monospace'],
        inter: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      colors: {
        // Git City 主题色彩
        'git-city': {
          // 背景色
          'bg-primary': '#0a0a1a',
          'bg-secondary': '#111827',
          'bg-glass': 'rgba(17, 24, 39, 0.95)',
          // 主色调
          'cyan': '#00d4ff',
          'blue': '#3b82f6',
          'green': '#00ff88',
          'gold': '#ffdd44',
          // 文字颜色
          'text-primary': '#ffffff',
          'text-secondary': '#94a3b8',
          'text-muted': '#64748b',
          // 边框颜色
          'border': 'rgba(255, 255, 255, 0.1)',
          'border-hover': 'rgba(255, 255, 255, 0.2)',
        },
        // 编程语言颜色
        'lang': {
          'js': '#f7df1e',
          'ts': '#3178c6',
          'python': '#3776ab',
          'java': '#b07219',
          'cpp': '#f34b7d',
          'c': '#555555',
          'csharp': '#239120',
          'go': '#00add8',
          'rust': '#dea584',
          'ruby': '#cc342d',
          'php': '#4f5d95',
          'swift': '#fa7343',
          'kotlin': '#a97bff',
          'dart': '#00b4ab',
          'html': '#e34c26',
          'css': '#563d7c',
          'vue': '#42b883',
          'shell': '#89e051',
        }
      },
      boxShadow: {
        'glow-cyan': '0 0 20px rgba(0, 212, 255, 0.3)',
        'glow-green': '0 0 20px rgba(0, 255, 136, 0.3)',
        'glow-gold': '0 0 20px rgba(255, 221, 68, 0.3)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 3s ease-in-out infinite',
        'glow': 'glow 2s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        glow: {
          '0%, 100%': { opacity: '0.6' },
          '50%': { opacity: '1' },
        },
      },
      backdropBlur: {
        'md': '12px',
      },
    },
  },
  plugins: [],
}
