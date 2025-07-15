import React from 'react';
import { cn } from '@/lib/utils';

interface CyberCardProps {
  children: React.ReactNode;
  title?: string;
  className?: string;
  variant?: 'default' | 'glass' | 'solid';
  glow?: boolean;
  animate?: boolean;
}

export const CyberCard = React.forwardRef<HTMLDivElement, CyberCardProps>(
  ({ children, title, className, variant = 'default', glow = false, animate = true, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          // Base styles
          'relative overflow-hidden rounded-cyber-lg border border-gray-800 p-8',
          
          // Variant styles
          variant === 'glass' && 'glass-cyber',
          variant === 'solid' && 'bg-cyber-surface',
          variant === 'default' && 'bg-cyber-surface-glass backdrop-blur-cyber',
          
          // Glow effect
          glow && 'shadow-cyber-glow',
          
          // Animation
          animate && 'transition-all duration-300 hover:shadow-cyber-glow-sm',
          
          className
        )}
        {...props}
      >
        {/* Animated background pulse */}
        {animate && (
          <div className="absolute -top-1/2 -left-1/2 w-[200%] h-[200%] bg-gradient-radial from-cyber-blue/10 to-transparent animate-pulse-glow pointer-events-none" />
        )}
        
        {/* Content */}
        <div className="relative z-10">
          {title && (
            <h2 className="text-cyber-2xl font-bold text-gradient-cyber mb-6">
              {title}
            </h2>
          )}
          {children}
        </div>
      </div>
    );
  }
);

CyberCard.displayName = 'CyberCard';

// Convenience components
export const CyberCardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex flex-col space-y-1.5 p-6 pb-4', className)}
      {...props}
    />
  )
);

CyberCardHeader.displayName = 'CyberCardHeader';

export const CyberCardTitle = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn('text-cyber-xl font-bold text-gradient-cyber', className)}
      {...props}
    />
  )
);

CyberCardTitle.displayName = 'CyberCardTitle';

export const CyberCardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <p
      ref={ref}
      className={cn('text-cyber-sm text-text-secondary', className)}
      {...props}
    />
  )
);

CyberCardDescription.displayName = 'CyberCardDescription';

export const CyberCardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />
  )
);

CyberCardContent.displayName = 'CyberCardContent';

export const CyberCardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex items-center p-6 pt-0', className)}
      {...props}
    />
  )
);

CyberCardFooter.displayName = 'CyberCardFooter'; 