'use client';

import { useState, useEffect, ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { DashboardSummary } from './DashboardSummary';
import { useAuth } from '@/context/AuthContext';

const SIDEBAR_COLLAPSED_KEY = 'cfo-sidebar-collapsed';
const HEADER_HEIGHT = '57px'; // Hauteur du header (py-3 = 12px*2 + contenu)
const SUMMARY_SPACING = '10px'; // Espacement entre header et summary
const SUMMARY_HEIGHT = '73px'; // Hauteur approximative du DashboardSummary
const DEMO_USER_ID = 'user-test-001';

interface AppLayoutProps {
  children: ReactNode;
  onNewConversation?: () => void;
  showSummaryBadge?: boolean;
  currentConversationId?: string;
  onSelectConversation?: (id: string) => void;
}

export function AppLayout({
  children,
  onNewConversation,
  showSummaryBadge = false,
  currentConversationId,
  onSelectConversation,
}: AppLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const { user } = useAuth();
  const userId = user?.id || DEMO_USER_ID;
  const pathname = usePathname();
  
  // Afficher le résumé financier UNIQUEMENT sur la page Chat (/)
  const showSummary = pathname === '/' || pathname === '/chat';

  // Charge l'état collapsed depuis localStorage au montage
  useEffect(() => {
    const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
    if (saved !== null) {
      setIsSidebarCollapsed(saved === 'true');
    }
    setIsInitialized(true);
  }, []);

  // Sauvegarde l'état collapsed dans localStorage
  useEffect(() => {
    if (isInitialized) {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(isSidebarCollapsed));
    }
  }, [isSidebarCollapsed, isInitialized]);

  const handleNewConversation = () => {
    if (onNewConversation) {
      onNewConversation();
    }
  };

  const handleToggleCollapse = () => {
    setIsSidebarCollapsed(!isSidebarCollapsed);
  };

  // Largeur de la sidebar selon l'état
  const sidebarWidth = isSidebarCollapsed ? '60px' : '240px';

  return (
    <div className="min-h-screen bg-background app-layout-container flex">
      {/* Sidebar - fixed */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onNewConversation={handleNewConversation}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
        currentConversationId={currentConversationId}
        onSelectConversation={onSelectConversation}
      />

      {/* Zone principale : Header + Content */}
      <div 
        className="flex-1 flex flex-col min-w-0 overflow-x-hidden"
        style={{
          marginLeft: `var(--sidebar-width, ${sidebarWidth})`,
          width: `calc(100% - var(--sidebar-width, ${sidebarWidth}))`,
          maxWidth: `calc(100% - var(--sidebar-width, ${sidebarWidth}))`,
        }}
      >
        {/* Header - fixed */}
        <Header
          onMenuClick={() => setIsSidebarOpen(true)}
          showSummaryBadge={showSummaryBadge}
          sidebarCollapsed={isSidebarCollapsed}
        />

        {/* Zone principale de contenu avec scroll */}
        <main
          className="flex-1 overflow-y-auto overflow-x-hidden bg-background transition-all duration-300"
          style={{
            paddingTop: HEADER_HEIGHT,
            position: 'relative',
            zIndex: 1,
            width: '100%',
            maxWidth: '100%',
          }}
        >
          {/* DashboardSummary - dans le flux normal, juste sous le header (UNIQUEMENT sur Chat) */}
          {showSummary && (
            <div 
              className="w-full flex-shrink-0 overflow-hidden"
              style={{
                marginTop: SUMMARY_SPACING,
                width: '100%',
                maxWidth: '100%',
                boxSizing: 'border-box',
              }}
            >
              <DashboardSummary userId={userId} />
            </div>
          )}

          {/* Contenu principal avec padding pour compenser header + summary */}
          <div
            style={{
              paddingTop: showSummary ? SUMMARY_HEIGHT : 0,
              marginTop: showSummary ? `-${SUMMARY_HEIGHT}` : 0,
            }}
          >
            {/* Wrapper pour le style responsive */}
            <div className="md:ml-0" style={{ ['--sidebar-width' as string]: sidebarWidth }}>
              {children}
            </div>
          </div>
        </main>
      </div>

      {/* Style pour gérer les marges sur mobile (pas de sidebar) */}
      <style jsx global>{`
        @media (max-width: 767px) {
          .app-layout-container > div[style*="margin-left"] {
            margin-left: 0 !important;
          }
        }
        @media (min-width: 768px) {
          .app-layout-container > div[style*="margin-left"] {
            margin-left: ${sidebarWidth};
          }
        }
      `}</style>
    </div>
  );
}
