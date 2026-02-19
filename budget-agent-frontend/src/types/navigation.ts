/**
 * Types pour la navigation hiérarchique
 */

export interface NavItem {
  id: string; // unique identifier
  icon: string;
  label: string;
  labelKey?: string; // key pour traductions (ex: 'nav.home')
  href?: string; // si c'est un link direct
  children?: NavItem[]; // pour items expandables
  defaultExpanded?: boolean; // true = ouvert par défaut
  isGroup?: boolean; // true = header de groupe (pas clickable)
}

export interface NavGroup extends NavItem {
  isGroup: true;
  children: NavItem[];
}
