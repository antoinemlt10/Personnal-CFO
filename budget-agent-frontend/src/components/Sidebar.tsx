'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from '@/hooks/useTranslation';
import { getNavigationItems } from '@/config/navigation';
import { NavItem } from './NavItem';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

interface ConversationPreview {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
}

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onNewConversation: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  currentConversationId?: string;
  onSelectConversation?: (id: string) => void;
}

export function Sidebar({
  isOpen,
  onClose,
  onNewConversation,
  isCollapsed,
  onToggleCollapse,
  currentConversationId,
  onSelectConversation,
}: SidebarProps) {
  const pathname = usePathname();
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const [recentConversations, setRecentConversations] = useState<ConversationPreview[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const { user } = useAuth();
  const { t, language } = useTranslation();
  const userId = user?.id || DEMO_USER_ID;

  // Navigation items hiérarchiques avec traductions
  const NAV_ITEMS = useMemo(
    () => getNavigationItems(t, language),
    [t, language]
  );

  // Charge les 5 dernières conversations
  const fetchRecentConversations = useCallback(async () => {
    try {
      setIsLoadingHistory(true);
      
      // Essaie d'abord l'API backend
      try {
        const res = await fetch(`${API_URL}/api/conversations?userId=${userId}&limit=5`);
        if (res.ok) {
          const data = await res.json();
          if (data.conversations && data.conversations.length > 0) {
            setRecentConversations(data.conversations);
            return;
          }
        }
      } catch (apiError) {
        console.warn('API conversations non disponible, utilisation de localStorage');
      }
      
      // Fallback sur localStorage (mode FAKE_DATA)
      const { getConversations } = await import('@/lib/conversationStorage');
      const localConversations = getConversations(userId);
      setRecentConversations(localConversations.slice(0, 5));
    } catch (error) {
      console.error('Erreur chargement historique:', error);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [userId]);

  // Charge l'historique au montage et quand l'utilisateur change
  useEffect(() => {
    fetchRecentConversations();
  }, [fetchRecentConversations]);

  // Rafraîchit l'historique périodiquement (toutes les 3 secondes) pour capturer les nouvelles conversations
  useEffect(() => {
    const interval = setInterval(() => {
      fetchRecentConversations();
    }, 3000);
    return () => clearInterval(interval);
  }, [fetchRecentConversations]);

  const handleNewConversation = () => {
    onNewConversation();
    onClose();
    // Refresh l'historique après création
    setTimeout(fetchRecentConversations, 500);
  };

  const handleSelectConversation = (id: string) => {
    if (onSelectConversation) {
      onSelectConversation(id);
    }
    onClose();
  };

  // Formate la date relative
  const formatRelativeDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return "À l'instant";
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    if (diffDays < 7) return `Il y a ${diffDays}j`;
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  // Largeur de la sidebar selon l'état
  const sidebarWidth = isCollapsed ? 'w-[60px]' : 'w-60';

  return (
    <>
      {/* Overlay mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40 md:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 h-full bg-card border-r border-border
          flex flex-col z-50
          transition-all duration-300 ease-in-out
          ${sidebarWidth}
          ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        `}
      >
        {/* Header sidebar avec bouton collapse */}
        <div className={`p-3 border-b border-border flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
          {!isCollapsed && (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-blue-600 dark:bg-blue-500 rounded-lg flex items-center justify-center text-white text-sm">
                💰
              </div>
              <span className="font-bold text-foreground">Mon CFO AI</span>
            </div>
          )}

          {/* Bouton collapse - visible uniquement sur desktop */}
          <button
            onClick={onToggleCollapse}
            className="hidden md:flex p-2 hover:bg-accent rounded-lg transition-colors cursor-pointer"
            title={isCollapsed ? 'Agrandir la sidebar' : 'Réduire la sidebar'}
          >
            <svg
              className={`w-4 h-4 text-muted-foreground transition-transform duration-300 ${isCollapsed ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
        </div>

        {/* Logo compact quand collapsed */}
        {isCollapsed && (
          <div className="p-3 flex justify-center border-b border-border">
            <div className="w-8 h-8 bg-blue-600 dark:bg-blue-500 rounded-lg flex items-center justify-center text-white text-sm">
              💰
            </div>
          </div>
        )}

        {/* Navigation principale hiérarchique */}
        <nav className="p-3 space-y-0.5 overflow-y-auto flex-1">
          {NAV_ITEMS.map((item) => (
            <NavItem
              key={item.id}
              item={item}
              level={0}
              isCollapsed={isCollapsed}
              onItemClick={onClose}
            />
          ))}
        </nav>

        {/* Section Historique - visible uniquement quand la sidebar n'est pas collapsed */}
        {!isCollapsed && (
          <div className="flex-1 overflow-y-auto border-t border-border">
            <div className="p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  {t.nav.history}
                </span>
                <Link
                  href="/history"
                  onClick={onClose}
                  className="text-xs text-primary hover:text-primary/80 hover:underline"
                >
                  {t.dashboard.viewDetails}
                </Link>
              </div>

              {isLoadingHistory ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="animate-pulse">
                      <div className="h-4 bg-muted rounded w-3/4 mb-1" />
                      <div className="h-3 bg-muted/50 rounded w-1/2" />
                    </div>
                  ))}
                </div>
              ) : recentConversations.length > 0 ? (
                <div className="space-y-1">
                  {recentConversations.map((conv) => {
                    const isCurrentConv = conv.id === currentConversationId;
                    return (
                      <button
                        key={conv.id}
                        onClick={() => handleSelectConversation(conv.id)}
                        className={`
                          w-full text-left px-2 py-2 rounded-lg transition-colors
                          ${isCurrentConv
                            ? 'bg-primary/10 border border-primary/20'
                            : 'hover:bg-accent'
                          }
                        `}
                      >
                        <p className={`text-sm truncate ${isCurrentConv ? 'text-primary font-medium' : 'text-foreground'}`}>
                          {conv.title}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {formatRelativeDate(conv.updatedAt)}
                          {conv.messageCount > 0 && ` • ${conv.messageCount} msg`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground text-center py-4">
                  {t.nav.noConversations}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Icon Historique quand collapsed */}
        {isCollapsed && (
          <div className="p-3 border-t border-border relative">
            <Link
              href="/history"
              onClick={onClose}
              onMouseEnter={() => setHoveredItem('history')}
              onMouseLeave={() => setHoveredItem(null)}
              className="flex justify-center items-center p-2 rounded-lg hover:bg-accent transition-colors"
            >
              <span className="text-lg">📜</span>
            </Link>
            {hoveredItem === 'history' && (
              <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-2 py-1 bg-popover border border-border text-popover-foreground text-xs rounded shadow-lg whitespace-nowrap z-50">
                {t.nav.history}
              </div>
            )}
          </div>
        )}

        {/* Séparateur + Actions secondaires */}
        <div className="p-3 border-t border-border">
          <div className="relative">
            <button
              onClick={handleNewConversation}
              onMouseEnter={() => setHoveredItem('new')}
              onMouseLeave={() => setHoveredItem(null)}
              className={`
                w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
                text-sm font-medium text-muted-foreground
                hover:bg-accent hover:text-accent-foreground transition-colors
                cursor-pointer
                ${isCollapsed ? 'justify-center' : ''}
              `}
            >
              <span className="text-lg">🔄</span>
              {!isCollapsed && <span>{t.nav.newConversation}</span>}
            </button>

            {/* Tooltip quand collapsed */}
            {isCollapsed && hoveredItem === 'new' && (
              <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-2 py-1 bg-popover border border-border text-popover-foreground text-xs rounded shadow-lg whitespace-nowrap z-50">
                {t.nav.newConversation}
              </div>
            )}
          </div>
        </div>

        {/* Footer sidebar */}
        {!isCollapsed && (
          <div className="p-3 border-t border-border">
            <div className="text-xs text-muted-foreground text-center">
              Mon CFO AI v1.0
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
