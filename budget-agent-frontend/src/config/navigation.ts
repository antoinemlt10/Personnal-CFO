/**
 * Configuration de la navigation hiérarchique
 * Cette structure définit tous les items de navigation avec leurs groupes et sous-menus
 */

import { NavItem } from '@/types/navigation';

export const getNavigationItems = (t: any, language: string): NavItem[] => [
  // CORE - Direct links
  {
    id: 'accueil',
    icon: '📊',
    label: t.nav.home,
    labelKey: 'nav.home',
    href: '/dashboard',
  },
  {
    id: 'chat',
    icon: '💬',
    label: t.nav.chat,
    labelKey: 'nav.chat',
    href: '/',
  },

  // DONNÉES - Expandable groups
  {
    id: 'transactions',
    icon: '📋',
    label: t.nav.transactions,
    labelKey: 'nav.transactions',
    defaultExpanded: false,
    children: [
      {
        id: 'transactions-list',
        icon: '📄',
        label: language === 'en' ? 'My transactions' : 'Mes transactions',
        href: '/transactions',
      },
      {
        id: 'transactions-import',
        icon: '⬆️',
        label: language === 'en' ? 'Import' : 'Importer',
        href: '/transactions/import',
      },
    ],
  },
  {
    id: 'analyses',
    icon: '📈',
    label: t.nav.analytics,
    labelKey: 'nav.analytics',
    defaultExpanded: false,
    children: [
      {
        id: 'analyses-overview',
        icon: '📊',
        label: language === 'en' ? 'Overview' : 'Vue d\'ensemble',
        href: '/analytics',
      },
      {
        id: 'analyses-categories',
        icon: '📉',
        label: language === 'en' ? 'By category' : 'Par catégorie',
        href: '/analytics/categories',
      },
    ],
  },

  // BUDGET GROUP - Main group header
  {
    id: 'budget',
    icon: '💰',
    label: language === 'en' ? 'BUDGET' : 'BUDGET',
    isGroup: true,
    defaultExpanded: false,
    children: [
      {
        id: 'budget-overview',
        icon: '📊',
        label: language === 'en' ? 'Overview' : 'Vue d\'ensemble',
        href: '/budget',
      },
      {
        id: 'budget-create',
        icon: '➕',
        label: language === 'en' ? 'New budget' : 'Nouveau budget',
        href: '/budget/create',
      },
      {
        id: 'budget-edit',
        icon: '✏️',
        label: language === 'en' ? 'Edit budget' : 'Modifier budget',
        href: '/budget/edit',
      },
    ],
  },

  // PLANNING GROUP - Main group header
  {
    id: 'planning',
    icon: '💰',
    label: language === 'en' ? 'PLANNING' : 'PLANIFICATION',
    isGroup: true,
    defaultExpanded: true, // TOUJOURS OUVERT
    children: [
      // Objectives subgroup
      {
        id: 'objectives',
        icon: '🎯',
        label: t.nav.goals,
        labelKey: 'nav.goals',
        defaultExpanded: false,
        children: [
          {
            id: 'objectives-list',
            icon: '📋',
            label: language === 'en' ? 'My goals' : 'Mes objectifs',
            href: '/goals',
          },
          {
            id: 'objectives-create',
            icon: '➕',
            label: language === 'en' ? 'Create' : 'Créer',
            href: '/goals/new',
          },
        ],
      },

      // Savings subgroup
      {
        id: 'savings',
        icon: '💎',
        label: t.nav.savings,
        labelKey: 'nav.savings',
        defaultExpanded: false,
        children: [
          {
            id: 'savings-list',
            icon: '💰',
            label: language === 'en' ? 'My savings' : 'Mon épargne',
            href: '/savings',
          },
          {
            id: 'savings-investments',
            icon: '📈',
            label: language === 'en' ? 'Investments' : 'Placements',
            href: '/savings/investments',
          },
        ],
      },

      // Simulator subgroup
      {
        id: 'simulator',
        icon: '📐',
        label: t.nav.simulator,
        labelKey: 'nav.simulator',
        defaultExpanded: false,
        children: [
          {
            id: 'simulator-create',
            icon: '🔨',
            label: language === 'en' ? 'Create simulation' : 'Créer une simulation',
            href: '/budget-simulator',
          },
          {
            id: 'simulator-saved',
            icon: '📊',
            label: language === 'en' ? 'My simulations' : 'Mes simulations',
            href: '/simulations',
          },
        ],
      },
    ],
  },

  // ORGANIZATION GROUP
  {
    id: 'organization',
    icon: '🏷️',
    label: language === 'en' ? 'ORGANIZATION' : 'ORGANISATION',
    isGroup: true,
    defaultExpanded: false,
    children: [
      // Categories subgroup
      {
        id: 'categories',
        icon: '🏷️',
        label: t.nav.categories,
        labelKey: 'nav.categories',
        defaultExpanded: false,
        children: [
          {
            id: 'categories-list',
            icon: '📋',
            label: language === 'en' ? 'My categories' : 'Mes catégories',
            href: '/categories',
          },
          {
            id: 'categories-create',
            icon: '➕',
            label: language === 'en' ? 'Create' : 'Créer',
            href: '/categories/new',
          },
        ],
      },

      // Budgets subgroup
      {
        id: 'budgets',
        icon: '💵',
        label: t.nav.budgets || (language === 'en' ? 'Budgets' : 'Budgets'),
        labelKey: 'nav.budgets',
        defaultExpanded: false,
        children: [
          {
            id: 'budgets-list',
            icon: '📊',
            label: language === 'en' ? 'My budgets' : 'Mes budgets',
            href: '/budgets',
          },
          {
            id: 'budgets-presets',
            icon: '⭐',
            label: language === 'en' ? 'Presets' : 'Présets',
            href: '/budgets/presets',
          },
        ],
      },
    ],
  },

  // ACCOUNT - Direct link
  {
    id: 'settings',
    icon: '⚙️',
    label: t.nav.settings,
    labelKey: 'nav.settings',
    href: '/settings',
  },
];
