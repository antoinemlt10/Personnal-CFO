import React from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';

const LABELS: Record<string, string> = {
  '/': 'Chat',
  '/dashboard': 'Dashboard',
  '/transactions': 'Transactions',
  '/analytics': 'Analytics',
  '/goals': 'Objectifs',
  '/savings': 'Épargne',
  '/budget-simulator': 'Simulateur budget',
  '/categories': 'Catégories',
  '/settings': 'Paramètres',
  '/history': 'Historique',
};

export const Breadcrumb: React.FC = () => {
  const pathname = usePathname();

  // Pour l’instant, routes à un seul niveau.
  const currentLabel = LABELS[pathname] ?? 'Page';

  if (pathname === undefined) return null;

  return (
    <nav
      aria-label="Fil d’ariane"
      className="px-4 sm:px-6 pt-3 pb-1 border-b border-border/60 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/70"
    >
      <ol className="flex items-center gap-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
          >
            <span className="text-sm">🏠</span>
            <span className="hidden xs:inline">Accueil</span>
          </Link>
        </li>
        {pathname !== '/' && (
          <>
            <span className="mx-1 text-muted-foreground/70">›</span>
            <li className="text-foreground font-medium truncate">
              {currentLabel}
            </li>
          </>
        )}
      </ol>
    </nav>
  );
};

