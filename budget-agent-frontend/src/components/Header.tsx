'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useAlerts } from '@/context/AlertsContext';
import { NotificationBell } from './NotificationBell';
import { AlertsPanel } from './AlertsPanel';
import { ThemeToggle } from './ThemeToggle';

interface HeaderProps {
  onMenuClick: () => void;
  showSummaryBadge?: boolean;
  sidebarCollapsed: boolean;
}

export function Header({ onMenuClick, showSummaryBadge = false, sidebarCollapsed }: HeaderProps) {
  const { user, signOut } = useAuth();
  const { settings } = useSettings();
  const { alerts, alertCount, hasUnreadAlerts, markAlertsAsRead } = useAlerts();
  const router = useRouter();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const alertsRef = useRef<HTMLDivElement>(null);

  // Ferme le dropdown si on clique ailleurs
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  const handleAlertsToggle = () => {
    setIsAlertsOpen(!isAlertsOpen);
    if (!isAlertsOpen) {
      markAlertsAsRead();
    }
  };

  // Génère les initiales pour l'avatar
  const getInitials = () => {
    if (settings.displayName) {
      return settings.displayName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    }
    if (user?.email) {
      return user.email[0].toUpperCase();
    }
    return 'U';
  };

  const displayName = settings.displayName || user?.email?.split('@')[0] || 'Utilisateur';

  // Calcul de la marge gauche selon l'état de la sidebar
  const marginLeft = sidebarCollapsed ? 'md:ml-[60px]' : 'md:ml-60';

  return (
    <header 
      className={`fixed top-0 right-0 left-0 ${marginLeft} border-b border-border px-4 py-3 flex items-center justify-between shadow-sm header-fixed`} 
      style={{ 
        zIndex: 10000,
        opacity: 1,
        backdropFilter: 'none',
        WebkitBackdropFilter: 'none',
        backgroundImage: 'none',
      }}
    >
      {/* Gauche: Burger (mobile) + Logo */}
      <div className="flex items-center gap-3">
        {/* Burger menu - visible uniquement sur mobile */}
        <button
          onClick={onMenuClick}
          className="header-button md:hidden"
          aria-label="Ouvrir le menu"
        >
          <svg className="w-5 h-5 text-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        {/* Logo - visible uniquement sur mobile */}
        <Link href="/dashboard" className="flex items-center gap-2 md:hidden">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white text-sm">
            💰
          </div>
          <span className="font-bold text-foreground">Mon CFO AI</span>
        </Link>
      </div>

      {/* Centre: Badges optionnels */}
      <div className="hidden sm:flex items-center gap-2">
        {showSummaryBadge && (
          <span className="px-2 py-1 bg-secondary text-secondary-foreground text-xs font-medium rounded-full">
            {settings.currency}
          </span>
        )}
      </div>

      {/* Droite: Alertes + Theme + Notifications + Avatar + Dropdown */}
      <div className="flex items-center gap-1 sm:gap-2">
        {/* Alerts Button */}
        <div className="relative" ref={alertsRef}>
          <button
            onClick={handleAlertsToggle}
            className="header-button relative"
            aria-label="Alertes budget"
          >
            <svg
              className={`w-5 h-5 ${alertCount > 0 ? 'text-amber-500 dark:text-amber-400' : 'text-muted-foreground'}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            {alertCount > 0 && (
              <span className={`absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center text-xs font-bold text-white rounded-full px-1 ${
                hasUnreadAlerts ? 'bg-red-500 animate-pulse' : 'bg-red-500'
              }`}>
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </button>

          {/* Alerts Panel */}
          <AlertsPanel
            alerts={alerts}
            isOpen={isAlertsOpen}
            onClose={() => setIsAlertsOpen(false)}
          />
        </div>

        {/* Theme Toggle */}
        <ThemeToggle />

        {/* Notification Bell */}
        <NotificationBell />

        {/* Avatar + Dropdown */}
        <div className="relative" ref={dropdownRef}>
        <button
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          className="user-dropdown-button flex items-center gap-2 px-3 py-2 rounded-lg transition-all"
        >
          {/* Avatar */}
          <div className="w-8 h-8 bg-blue-600 dark:bg-blue-500 rounded-full flex items-center justify-center shadow-sm">
            <span className="text-sm font-bold text-white">{getInitials()}</span>
          </div>
          {/* Nom - masqué sur mobile */}
          <span className="hidden sm:block text-sm font-semibold text-foreground max-w-[120px] truncate">
            {displayName}
          </span>
          {/* Chevron */}
          <svg
            className={`w-4 h-4 text-foreground/70 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {/* Dropdown menu */}
        {isDropdownOpen && (
          <div className="absolute right-0 mt-2 w-56 bg-card rounded-xl shadow-lg border border-border py-2 z-[110]">
            {/* Info utilisateur */}
            <div className="px-4 py-2 border-b border-border">
              <p className="text-sm font-medium text-foreground truncate">{displayName}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.email || 'Mode démo'}</p>
            </div>

            {/* Actions */}
            <div className="py-1">
              <Link
                href="/settings"
                onClick={() => setIsDropdownOpen(false)}
                className="flex items-center gap-3 px-4 py-2 text-sm text-foreground hover:bg-accent"
              >
                <span>⚙️</span>
                <span>Réglages</span>
              </Link>
            </div>

            {/* Déconnexion */}
            <div className="border-t border-border py-1">
              {user ? (
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-3 px-4 py-2 text-sm text-destructive hover:bg-destructive/10"
                >
                  <span>🚪</span>
                  <span>Se déconnecter</span>
                </button>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setIsDropdownOpen(false)}
                  className="flex items-center gap-3 px-4 py-2 text-sm text-primary hover:bg-primary/10"
                >
                  <span>🔑</span>
                  <span>Se connecter</span>
                </Link>
              )}
            </div>
          </div>
        )}
        </div>
      </div>
    </header>
  );
}
