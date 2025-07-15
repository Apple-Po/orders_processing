import React from 'react';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

const cyberButtonVariants = cva(
  // Base styles
  'inline-flex items-center justify-center rounded-cyber-pill font-bold uppercase tracking-cyber transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-cyber-blue focus:ring-opacity-50 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:transform-none',
  {
    variants: {
      variant: {
        primary: 'bg-gradient-cyber text-white shadow-cyber-glow hover:scale-105 hover:shadow-cyber-glow-lg',
        secondary: 'bg-transparent border-2 border-cyber-blue text-cyber-blue hover:bg-cyber-blue/10 hover:shadow-cyber-glow-sm',
        outline: 'bg-transparent border-2 border-cyber-magenta text-cyber-magenta hover:bg-cyber-magenta/10 hover:shadow-cyber-glow-magenta',
        ghost: 'bg-transparent text-cyber-blue hover:bg-cyber-blue/10 hover:text-cyber-magenta',
        destructive: 'bg-red-600 text-white shadow-[0_0_30px_rgba(220,38,38,0.5)] hover:scale-105 hover:shadow-[0_0_50px_rgba(220,38,38,0.8)]',
        success: 'bg-green-600 text-white shadow-[0_0_30px_rgba(34,197,94,0.5)] hover:scale-105 hover:shadow-[0_0_50px_rgba(34,197,94,0.8)]',
      },
      size: {
        sm: 'px-6 py-2 text-cyber-sm',
        md: 'px-12 py-4 text-cyber-base',
        lg: 'px-16 py-6 text-cyber-lg',
        xl: 'px-20 py-8 text-cyber-xl',
        icon: 'w-12 h-12 p-0',
      },
      glow: {
        true: 'animate-glow-pulse',
        false: '',
      },
      floating: {
        true: 'animate-float',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
      glow: false,
      floating: false,
    },
  }
);

interface CyberButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof cyberButtonVariants> {
  asChild?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const CyberButton = React.forwardRef<HTMLButtonElement, CyberButtonProps>(
  ({ 
    className, 
    variant, 
    size, 
    glow, 
    floating, 
    loading, 
    leftIcon, 
    rightIcon, 
    children, 
    disabled,
    ...props 
  }, ref) => {
    const isDisabled = disabled || loading;
    
    return (
      <button
        ref={ref}
        disabled={isDisabled}
        className={cn(
          cyberButtonVariants({ variant, size, glow, floating }),
          className
        )}
        {...props}
      >
        {loading && (
          <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        )}
        {leftIcon && !loading && (
          <span className="mr-2 flex items-center">{leftIcon}</span>
        )}
        {children}
        {rightIcon && (
          <span className="ml-2 flex items-center">{rightIcon}</span>
        )}
      </button>
    );
  }
);

CyberButton.displayName = 'CyberButton';

// Convenience components for common button types
export const CyberButtonGroup = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex space-x-2', className)}
      {...props}
    />
  )
);

CyberButtonGroup.displayName = 'CyberButtonGroup';

// Icon button variant
export const CyberIconButton = React.forwardRef<HTMLButtonElement, Omit<CyberButtonProps, 'size'> & { size?: 'sm' | 'md' | 'lg' }>(
  ({ size = 'md', ...props }, ref) => {
    const iconSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-16 h-16' : 'w-12 h-12';
    
    return (
      <CyberButton
        ref={ref}
        size="icon"
        className={cn(iconSize)}
        {...props}
      />
    );
  }
);

CyberIconButton.displayName = 'CyberIconButton';

// Floating action button
export const CyberFAB = React.forwardRef<HTMLButtonElement, Omit<CyberButtonProps, 'size' | 'floating'>>(
  ({ className, ...props }, ref) => (
    <CyberButton
      ref={ref}
      size="icon"
      floating
      glow
      className={cn('fixed bottom-8 right-8 z-50 w-16 h-16 rounded-full shadow-2xl', className)}
      {...props}
    />
  )
);

CyberFAB.displayName = 'CyberFAB'; 