import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Existing colors maintained for compatibility
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        chart: {
          '1': 'hsl(var(--chart-1))',
          '2': 'hsl(var(--chart-2))',
          '3': 'hsl(var(--chart-3))',
          '4': 'hsl(var(--chart-4))',
          '5': 'hsl(var(--chart-5))',
        },
        
        // Cyberpunk Color Palette
        'cyber-blue': '#00D9FF',
        'cyber-magenta': '#FF00FF',
        'cyber-dark': '#0A0A0A',
        'cyber-surface': '#141414',
        'cyber-surface-glass': 'rgba(20, 20, 20, 0.6)',
        
        // Text colors
        'text-primary': '#FFFFFF',
        'text-secondary': '#CCCCCC',
        'text-muted': '#666666',
        'text-accent': '#00D9FF',
      },
      
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        
        // Cyberpunk specific radius
        'cyber-lg': '20px',
        'cyber-pill': '50px',
        'cyber-md': '12px',
        'cyber-sm': '10px',
      },
      
      // Custom shadow effects
      boxShadow: {
        'cyber-glow': '0 0 30px rgba(0, 217, 255, 0.5)',
        'cyber-glow-lg': '0 0 50px rgba(255, 0, 255, 0.8)',
        'cyber-glow-sm': '0 0 20px rgba(0, 217, 255, 0.5)',
        'cyber-glow-blue': '0 0 30px rgba(0, 217, 255, 0.5)',
        'cyber-glow-magenta': '0 0 30px rgba(255, 0, 255, 0.5)',
      },
      
      // Custom animations
      animation: {
        'grid-move': 'grid-move 20s linear infinite',
        'float': 'float 3s ease-in-out infinite',
        'gradient-shift': 'gradient-shift 5s ease infinite',
        'pulse-glow': 'pulse-glow 4s ease-in-out infinite',
        'glow-pulse': 'glow-pulse 2s ease-in-out infinite',
      },
      
      // Custom keyframes
      keyframes: {
        'grid-move': {
          '0%': { transform: 'translate(0, 0)' },
          '100%': { transform: 'translate(50px, 50px)' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'gradient-shift': {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' },
        },
        'pulse-glow': {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.5' },
          '50%': { transform: 'scale(1.1)', opacity: '0.8' },
        },
        'glow-pulse': {
          '0%, 100%': { boxShadow: '0 0 20px rgba(0, 217, 255, 0.5)' },
          '50%': { boxShadow: '0 0 40px rgba(0, 217, 255, 0.8)' },
        },
      },
      
      // Custom background images
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-cyber': 'linear-gradient(45deg, #00D9FF, #FF00FF)',
        'gradient-cyber-vertical': 'linear-gradient(180deg, #00D9FF, #FF00FF)',
        'cyber-grid': 'linear-gradient(rgba(0, 217, 255, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 217, 255, 0.1) 1px, transparent 1px)',
      },
      
      // Custom background sizes
      backgroundSize: {
        'cyber-grid': '50px 50px',
      },
      
      // Custom backdrop blur
      backdropBlur: {
        'cyber': '10px',
      },
      
      // Custom container sizes
      maxWidth: {
        'cyber': '1400px',
      },
      
      // Custom spacing for cyberpunk layouts
      spacing: {
        'cyber-sm': '20px',
        'cyber-md': '40px',
        'cyber-lg': '60px',
        'cyber-xl': '80px',
      },
      
      // Custom font sizes
      fontSize: {
        'cyber-xs': '12px',
        'cyber-sm': '14px',
        'cyber-base': '16px',
        'cyber-lg': '18px',
        'cyber-xl': '24px',
        'cyber-2xl': '36px',
        'cyber-3xl': '48px',
      },
      
      // Custom letter spacing
      letterSpacing: {
        'cyber': '0.1em',
        'cyber-wide': '0.2em',
      },
    },
  },
  plugins: [
    // Custom utility classes plugin
    function({ addUtilities }: any) {
      addUtilities({
        // Text glow utilities
        '.text-glow': {
          textShadow: '0 0 10px #00D9FF',
        },
        '.text-glow-magenta': {
          textShadow: '0 0 10px #FF00FF',
        },
        '.text-glow-lg': {
          textShadow: '0 0 20px #00D9FF',
        },
        
        // Gradient text utilities
        '.text-gradient-cyber': {
          background: 'linear-gradient(45deg, #00D9FF, #FF00FF)',
          '-webkit-background-clip': 'text',
          '-webkit-text-fill-color': 'transparent',
          'background-clip': 'text',
        },
        
        // Background utilities
        '.bg-cyber-grid': {
          backgroundImage: 'linear-gradient(rgba(0, 217, 255, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 217, 255, 0.1) 1px, transparent 1px)',
          backgroundSize: '50px 50px',
        },
        
        // Glass morphism utilities
        '.glass-cyber': {
          background: 'rgba(20, 20, 20, 0.6)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
        },
        
        // Cyber button utilities
        '.btn-cyber': {
          background: 'linear-gradient(45deg, #00D9FF, #FF00FF)',
          borderRadius: '50px',
          padding: '12px 48px',
          color: '#FFFFFF',
          fontWeight: 'bold',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          boxShadow: '0 0 30px rgba(0, 217, 255, 0.5)',
          transition: 'all 0.3s ease',
        },
        
        '.btn-cyber:hover': {
          transform: 'scale(1.05)',
          boxShadow: '0 0 50px rgba(255, 0, 255, 0.8)',
        },
        
        // Cyber card utilities
        '.card-cyber': {
          background: 'rgba(20, 20, 20, 0.6)',
          backdropFilter: 'blur(10px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '20px',
          position: 'relative',
          overflow: 'hidden',
        },
        
        // Animated grid background
        '.bg-cyber-grid-animated': {
          backgroundImage: 'linear-gradient(rgba(0, 217, 255, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0, 217, 255, 0.1) 1px, transparent 1px)',
          backgroundSize: '50px 50px',
          animation: 'grid-move 20s linear infinite',
        },
      });
    },
  ],
}

export default config 