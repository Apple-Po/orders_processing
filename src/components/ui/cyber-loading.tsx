import React from 'react';
import { cn } from '@/lib/utils';
import { Loader2, Zap, Activity } from 'lucide-react';

// Basic loading spinner
interface CyberSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  color?: 'blue' | 'magenta' | 'white';
  className?: string;
}

export const CyberSpinner = React.forwardRef<HTMLDivElement, CyberSpinnerProps>(
  ({ size = 'md', color = 'blue', className, ...props }, ref) => {
    const sizeClasses = {
      sm: 'w-4 h-4 border-2',
      md: 'w-6 h-6 border-2',
      lg: 'w-8 h-8 border-3',
      xl: 'w-12 h-12 border-4',
    };

    const colorClasses = {
      blue: 'border-cyber-blue border-t-transparent',
      magenta: 'border-cyber-magenta border-t-transparent',
      white: 'border-white border-t-transparent',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'animate-spin rounded-full',
          sizeClasses[size],
          colorClasses[color],
          className
        )}
        {...props}
      />
    );
  }
);

CyberSpinner.displayName = 'CyberSpinner';

// Glowing loading spinner
export const CyberGlowSpinner = React.forwardRef<HTMLDivElement, CyberSpinnerProps>(
  ({ size = 'md', color = 'blue', className, ...props }, ref) => {
    const sizeClasses = {
      sm: 'w-4 h-4',
      md: 'w-6 h-6',
      lg: 'w-8 h-8',
      xl: 'w-12 h-12',
    };

    const glowClasses = {
      blue: 'text-cyber-blue shadow-cyber-glow-sm',
      magenta: 'text-cyber-magenta shadow-cyber-glow-magenta',
      white: 'text-white shadow-[0_0_20px_rgba(255,255,255,0.5)]',
    };

    return (
      <div
        ref={ref}
        className={cn(
          'animate-spin',
          sizeClasses[size],
          glowClasses[color],
          className
        )}
        {...props}
      >
        <Loader2 className="w-full h-full" />
      </div>
    );
  }
);

CyberGlowSpinner.displayName = 'CyberGlowSpinner';

// Pulse loading indicator
interface CyberPulseProps {
  size?: 'sm' | 'md' | 'lg';
  color?: 'blue' | 'magenta';
  className?: string;
}

export const CyberPulse = React.forwardRef<HTMLDivElement, CyberPulseProps>(
  ({ size = 'md', color = 'blue', className, ...props }, ref) => {
    const sizeClasses = {
      sm: 'w-2 h-2',
      md: 'w-3 h-3',
      lg: 'w-4 h-4',
    };

    const colorClasses = {
      blue: 'bg-cyber-blue shadow-cyber-glow-sm',
      magenta: 'bg-cyber-magenta shadow-cyber-glow-magenta',
    };

    return (
      <div className={cn('flex space-x-1', className)} ref={ref} {...props}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={cn(
              'rounded-full animate-pulse',
              sizeClasses[size],
              colorClasses[color]
            )}
            style={{
              animationDelay: `${i * 0.2}s`,
            }}
          />
        ))}
      </div>
    );
  }
);

CyberPulse.displayName = 'CyberPulse';

// Progress bar
interface CyberProgressProps {
  value: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  color?: 'blue' | 'magenta' | 'gradient';
  showPercentage?: boolean;
  animated?: boolean;
  className?: string;
}

export const CyberProgress = React.forwardRef<HTMLDivElement, CyberProgressProps>(
  ({ 
    value, 
    max = 100, 
    size = 'md', 
    color = 'gradient', 
    showPercentage = true,
    animated = true,
    className,
    ...props 
  }, ref) => {
    const percentage = Math.min((value / max) * 100, 100);
    
    const sizeClasses = {
      sm: 'h-2',
      md: 'h-4',
      lg: 'h-6',
    };

    const colorClasses = {
      blue: 'bg-cyber-blue shadow-cyber-glow-sm',
      magenta: 'bg-cyber-magenta shadow-cyber-glow-magenta',
      gradient: 'bg-gradient-cyber shadow-cyber-glow',
    };

    return (
      <div ref={ref} className={cn('space-y-2', className)} {...props}>
        {showPercentage && (
          <div className="flex justify-between text-cyber-sm">
            <span className="text-text-secondary">Progress</span>
            <span className="text-cyber-blue font-mono">
              {Math.round(percentage)}%
            </span>
          </div>
        )}
        
        <div className={cn(
          'w-full bg-cyber-surface rounded-full overflow-hidden border border-gray-700',
          sizeClasses[size]
        )}>
          <div
            className={cn(
              'h-full transition-all duration-500 ease-out',
              colorClasses[color],
              animated && 'animate-gradient-shift'
            )}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    );
  }
);

CyberProgress.displayName = 'CyberProgress';

// Loading overlay
interface CyberLoadingOverlayProps {
  show: boolean;
  message?: string;
  progress?: number;
  className?: string;
  children?: React.ReactNode;
}

export const CyberLoadingOverlay = React.forwardRef<HTMLDivElement, CyberLoadingOverlayProps>(
  ({ show, message = 'Loading...', progress, className, children, ...props }, ref) => {
    if (!show) return null;

    return (
      <div
        ref={ref}
        className={cn(
          'fixed inset-0 bg-cyber-dark/80 backdrop-blur-sm flex items-center justify-center z-50',
          className
        )}
        {...props}
      >
        <div className="bg-cyber-surface/90 backdrop-blur-lg rounded-cyber-lg p-8 border border-gray-700 min-w-[300px] text-center">
          <div className="space-y-6">
            <div className="flex justify-center">
              <CyberGlowSpinner size="xl" />
            </div>
            
            <div className="space-y-2">
              <h3 className="text-cyber-xl font-bold text-gradient-cyber">
                {message}
              </h3>
              
              {progress !== undefined && (
                <CyberProgress 
                  value={progress} 
                  showPercentage={true}
                  animated={true}
                />
              )}
            </div>
            
            {children}
          </div>
        </div>
      </div>
    );
  }
);

CyberLoadingOverlay.displayName = 'CyberLoadingOverlay';

// Skeleton loader
interface CyberSkeletonProps {
  width?: string | number;
  height?: string | number;
  className?: string;
  animated?: boolean;
}

export const CyberSkeleton = React.forwardRef<HTMLDivElement, CyberSkeletonProps>(
  ({ width = '100%', height = '1rem', className, animated = true, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'bg-cyber-surface/50 rounded-cyber-sm',
          animated && 'animate-pulse',
          className
        )}
        style={{
          width: typeof width === 'number' ? `${width}px` : width,
          height: typeof height === 'number' ? `${height}px` : height,
        }}
        {...props}
      />
    );
  }
);

CyberSkeleton.displayName = 'CyberSkeleton';

// Activity indicator
interface CyberActivityProps {
  active?: boolean;
  size?: 'sm' | 'md' | 'lg';
  type?: 'pulse' | 'activity' | 'zap';
  className?: string;
}

export const CyberActivity = React.forwardRef<HTMLDivElement, CyberActivityProps>(
  ({ active = true, size = 'md', type = 'pulse', className, ...props }, ref) => {
    const sizeClasses = {
      sm: 'w-3 h-3',
      md: 'w-4 h-4',
      lg: 'w-6 h-6',
    };

    const icons = {
      pulse: <div className="w-full h-full bg-cyber-blue rounded-full animate-ping" />,
      activity: <Activity className="w-full h-full text-cyber-blue" />,
      zap: <Zap className="w-full h-full text-cyber-magenta" />,
    };

    return (
      <div
        ref={ref}
        className={cn(
          'flex items-center justify-center',
          sizeClasses[size],
          active ? 'opacity-100' : 'opacity-30',
          className
        )}
        {...props}
      >
        {icons[type]}
      </div>
    );
  }
);

CyberActivity.displayName = 'CyberActivity';

// Loading button state
interface CyberButtonLoadingProps {
  loading?: boolean;
  children: React.ReactNode;
  loadingText?: string;
  spinnerSize?: 'sm' | 'md';
  className?: string;
}

export const CyberButtonLoading = React.forwardRef<HTMLSpanElement, CyberButtonLoadingProps>(
  ({ loading = false, children, loadingText, spinnerSize = 'sm', className, ...props }, ref) => {
    return (
      <span ref={ref} className={cn('flex items-center', className)} {...props}>
        {loading && (
          <CyberSpinner 
            size={spinnerSize} 
            color="white" 
            className="mr-2" 
          />
        )}
        {loading && loadingText ? loadingText : children}
      </span>
    );
  }
);

CyberButtonLoading.displayName = 'CyberButtonLoading'; 