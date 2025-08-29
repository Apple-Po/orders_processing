'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import { cn } from '@/lib/utils';
import { 
  Home, 
  Upload, 
  Database, 
  Settings, 
  Activity, 
  FileText,
  Menu,
  X,
  Zap,
  LogOut,
  Shield,
  User
} from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  description?: string;
}

interface CyberNavbarProps {
  className?: string;
  title?: string;
  items?: NavItem[];
  showActivity?: boolean;
  activityCount?: number;
}

const defaultNavItems: NavItem[] = [
  {
    href: '/',
    label: 'Dashboard',
    icon: <Home className="w-5 h-5" />,
    description: 'Main processing dashboard'
  },
  {
    href: '/orders',
    label: 'Orders',
    icon: <Upload className="w-5 h-5" />,
    description: 'Upload and process orders'
  },
  {
    href: '/data-management',
    label: 'Data Management',
    icon: <Database className="w-5 h-5" />,
    description: 'Manage product and carrier data'
  },
  {
    href: '/reports',
    label: 'Reports',
    icon: <FileText className="w-5 h-5" />,
    description: 'View processing reports'
  },
  {
    href: '/settings',
    label: 'Settings',
    icon: <Settings className="w-5 h-5" />,
    description: 'Application settings'
  },
];

export const CyberNavbar = React.forwardRef<HTMLDivElement, CyberNavbarProps>(
  ({ 
    className, 
    title = 'Yes We Fulfill',
    items = defaultNavItems,
    showActivity = true,
    activityCount = 0,
    ...props 
  }, ref) => {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const pathname = usePathname();
    const { data: session, status } = useSession();

    const handleSignOut = async () => {
      await signOut({ callbackUrl: '/auth/signin' });
    };

    useEffect(() => {
      const handleScroll = () => {
        setScrolled(window.scrollY > 10);
      };

      const handleClickOutside = (event: MouseEvent) => {
        if (showUserMenu && !(event.target as Element).closest('.user-menu')) {
          setShowUserMenu(false);
        }
      };

      window.addEventListener('scroll', handleScroll);
      document.addEventListener('click', handleClickOutside);
      
      return () => {
        window.removeEventListener('scroll', handleScroll);
        document.removeEventListener('click', handleClickOutside);
      };
    }, [showUserMenu]);

    return (
      <nav
        ref={ref}
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-300',
          'bg-cyber-dark/80 backdrop-blur-cyber border-b border-cyber-blue/30',
          scrolled && 'shadow-cyber-glow-sm bg-cyber-dark/90',
          className
        )}
        {...props}
      >
        <div className="max-w-cyber mx-auto px-cyber-md">
          <div className="flex items-center justify-between h-16">
            {/* Logo/Title */}
            <Link href="/" className="flex items-center group">
              <div className="relative h-8 group-hover:text-glow transition-all duration-300">
                <img 
                  src="/Yes-We-Fulfill-Logo-White.png" 
                  alt="Yes We Fulfill Logo"
                  className="h-full object-contain opacity-0"
                />
                <div 
                  className="absolute inset-0"
                  style={{
                    background: 'linear-gradient(135deg, #00D9FF 0%, #FF00FF 100%)',
                    maskImage: 'url(/Yes-We-Fulfill-Logo-White.png)',
                    WebkitMaskImage: 'url(/Yes-We-Fulfill-Logo-White.png)',
                    maskSize: 'contain',
                    WebkitMaskSize: 'contain',
                    maskRepeat: 'no-repeat',
                    WebkitMaskRepeat: 'no-repeat',
                    maskPosition: 'center left',
                    WebkitMaskPosition: 'center left',
                    filter: 'drop-shadow(0 0 8px rgba(0, 217, 255, 0.4))'
                  }}
                />
              </div>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center space-x-8">
              {items.map((item) => {
                const isActive = pathname === item.href;
                
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'relative flex items-center space-x-2 px-4 py-2 rounded-cyber-md transition-all duration-300 group',
                      'hover:bg-cyber-surface/20 hover:shadow-cyber-glow-sm',
                      isActive && 'bg-cyber-blue/10 shadow-cyber-glow-sm'
                    )}
                  >
                    {/* Icon */}
                    <span className={cn(
                      'transition-colors duration-300',
                      isActive ? 'text-cyber-blue' : 'text-text-secondary group-hover:text-cyber-magenta'
                    )}>
                      {item.icon}
                    </span>
                    
                    {/* Label */}
                    <span className={cn(
                      'font-medium transition-colors duration-300',
                      isActive ? 'text-cyber-blue text-glow' : 'text-text-primary group-hover:text-cyber-magenta'
                    )}>
                      {item.label}
                    </span>
                    
                    {/* Active indicator */}
                    {isActive && (
                      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-cyber animate-gradient-shift" />
                    )}
                    
                    {/* Hover underline */}
                    <div className={cn(
                      'absolute bottom-0 left-0 h-0.5 bg-cyber-magenta transition-all duration-300',
                      'w-0 group-hover:w-full',
                      isActive && 'w-0'
                    )} />
                  </Link>
                );
              })}
            </div>

            {/* Activity Indicator, User Menu & Mobile Menu Button */}
            <div className="flex items-center space-x-4">
              {/* Activity Indicator */}
              {showActivity && (
                <div className="hidden md:flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-cyber-blue animate-pulse" />
                  <span className="text-cyber-sm text-text-secondary">
                    {activityCount} active
                  </span>
                </div>
              )}

              {/* User Menu */}
              {session && (
                <div className="relative user-menu">
                  <button
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="hidden md:flex items-center space-x-2 px-3 py-2 rounded-cyber-md bg-cyber-surface/20 hover:bg-cyber-blue/10 text-text-primary hover:text-cyber-blue transition-all duration-300"
                  >
                    <User className="w-4 h-4" />
                    <span className="text-cyber-sm font-medium">{session.user?.name}</span>
                    {session.user && (session.user as any).role === 'admin' && (
                      <Shield className="w-3 h-3 text-cyber-magenta" />
                    )}
                  </button>

                  {/* User Dropdown */}
                  {showUserMenu && (
                    <div className="absolute right-0 top-full mt-2 w-48 bg-cyber-dark/95 backdrop-blur-cyber border border-cyber-blue/20 rounded-cyber-md shadow-cyber-glow-md z-50">
                      <div className="p-2">
                        <div className="px-3 py-2 text-cyber-xs text-text-muted border-b border-cyber-surface/30">
                          {session.user?.email}
                        </div>
                        <button
                          onClick={handleSignOut}
                          className="w-full flex items-center space-x-2 px-3 py-2 text-cyber-sm text-text-primary hover:bg-cyber-surface/20 hover:text-red-400 rounded-cyber-sm transition-all duration-300"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Mobile Menu Button */}
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="md:hidden p-2 rounded-cyber-md bg-cyber-surface/50 text-text-primary hover:bg-cyber-blue/10 hover:text-cyber-blue transition-all duration-300"
              >
                {isMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="md:hidden border-t border-cyber-blue/20 bg-cyber-dark/95 backdrop-blur-cyber">
            <div className="max-w-cyber mx-auto px-cyber-md py-4">
              <div className="space-y-2">
                {items.map((item) => {
                  const isActive = pathname === item.href;
                  
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMenuOpen(false)}
                      className={cn(
                        'flex items-center space-x-3 px-4 py-3 rounded-cyber-md transition-all duration-300',
                        'hover:bg-cyber-surface/20 hover:shadow-cyber-glow-sm',
                        isActive && 'bg-cyber-blue/10 shadow-cyber-glow-sm'
                      )}
                    >
                      <span className={cn(
                        'transition-colors duration-300',
                        isActive ? 'text-cyber-blue' : 'text-text-secondary'
                      )}>
                        {item.icon}
                      </span>
                      
                      <div className="flex-1">
                        <div className={cn(
                          'font-medium transition-colors duration-300',
                          isActive ? 'text-cyber-blue text-glow' : 'text-text-primary'
                        )}>
                          {item.label}
                        </div>
                        {item.description && (
                          <div className="text-cyber-xs text-text-muted">
                            {item.description}
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
              
              {/* Mobile Activity Indicator */}
              {showActivity && (
                <div className="mt-4 pt-4 border-t border-cyber-blue/20">
                  <div className="flex items-center space-x-2 px-4">
                    <Activity className="w-4 h-4 text-cyber-blue animate-pulse" />
                    <span className="text-cyber-sm text-text-secondary">
                      {activityCount} active processes
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>
    );
  }
);

CyberNavbar.displayName = 'CyberNavbar';

// Navbar spacer component to add appropriate top padding to content
export const CyberNavbarSpacer = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('h-16', className)} {...props} />
  )
);

CyberNavbarSpacer.displayName = 'CyberNavbarSpacer'; 