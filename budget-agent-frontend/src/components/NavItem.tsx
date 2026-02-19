'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NavItem as NavItemType } from '@/types/navigation';

interface NavItemProps {
  item: NavItemType;
  level?: number;
  isCollapsed?: boolean;
  onItemClick?: () => void;
}

export function NavItem({ item, level = 0, isCollapsed = false, onItemClick }: NavItemProps) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(item.defaultExpanded || false);
  const [hasManuallyToggled, setHasManuallyToggled] = useState(false);
  const hasChildren = item.children && item.children.length > 0;
  const isActive = pathname === item.href;
  const isGroupHeader = item.isGroup;
  
  // Auto-expand si un enfant est actif
  useEffect(() => {
    if (hasChildren) {
      const hasActiveChild = item.children?.some(child => {
        if (child.href === pathname) return true;
        if (child.children) {
          return child.children.some(grandchild => grandchild.href === pathname);
        }
        return false;
      });
      
      if (hasActiveChild) {
        // Si un enfant est actif, on expand toujours (même si fermé manuellement)
        // Cela permet de toujours voir où on se trouve dans la navigation
        setExpanded((prevExpanded) => {
          if (!prevExpanded) {
            setHasManuallyToggled(false); // Reset le flag pour permettre l'auto-expansion future
            return true;
          }
          return prevExpanded;
        });
      }
    }
  }, [pathname, hasChildren, item.children]); // pathname change = navigation, on vérifie si on doit expand

  const paddingLeft = isCollapsed ? '0' : `${level * 16 + 12}px`;
  const iconSize = level === 0 ? 'text-lg' : 'text-base';
  
  // GROUP HEADER (like "PLANIFICATION") - Hidden when collapsed
  if (isGroupHeader) {
    if (isCollapsed) return null; // Hide group headers when collapsed
    
    return (
      <div style={{ marginTop: level === 0 ? '16px' : '8px' }}>
        <button
          onClick={() => {
            setHasManuallyToggled(true);
            setExpanded(!expanded);
          }}
          className={`
            w-full flex items-center gap-2 px-3 py-2 rounded-lg
            text-xs font-semibold uppercase tracking-wide
            text-muted-foreground hover:text-foreground
            transition-all duration-200
          `}
          style={{ paddingLeft }}
        >
          <span className={iconSize}>{item.icon}</span>
          <span className="flex-1 text-left">{item.label}</span>
          {hasChildren && (
            <span className="text-[10px] transition-transform duration-200" style={{ transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)' }}>
              ▼
            </span>
          )}
        </button>
        
        {hasChildren && expanded && item.children && (
          <div className="mt-1 space-y-0.5">
            {item.children.map((child) => (
              <NavItem 
                key={child.id} 
                item={child} 
                level={level + 1} 
                isCollapsed={isCollapsed}
                onItemClick={onItemClick}
              />
            ))}
          </div>
        )}
      </div>
    );
  }
  
  // EXPANDABLE ITEM (with children, no direct href)
  if (hasChildren && !item.href) {
    // When collapsed, show only top-level items (no expandable)
    if (isCollapsed && level > 0) return null;
    
    return (
      <div>
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!isCollapsed) {
              setHasManuallyToggled(true);
              setExpanded(!expanded);
            }
          }}
          className={`
            w-full flex items-center gap-2 px-3 py-2.5 rounded-lg
            text-sm font-medium transition-all duration-200
            ${isCollapsed ? 'justify-center' : ''}
            ${expanded 
              ? 'bg-accent/50 text-accent-foreground' 
              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            }
          `}
          style={{ paddingLeft }}
        >
          <span className={iconSize}>{item.icon}</span>
          {!isCollapsed && (
            <>
              <span className="flex-1 text-left">{item.label}</span>
              <span className="text-xs transition-transform duration-200" style={{ transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)' }}>
                ▼
              </span>
            </>
          )}
        </button>
        
        {expanded && !isCollapsed && item.children && (
          <div className="mt-1 space-y-0.5">
            {item.children.map((child) => (
              <NavItem 
                key={child.id} 
                item={child} 
                level={level + 1} 
                isCollapsed={isCollapsed}
                onItemClick={onItemClick}
              />
            ))}
          </div>
        )}
      </div>
    );
  }
  
  // DIRECT LINK
  if (item.href) {
    return (
      <Link href={item.href} onClick={onItemClick}>
        <div
          className={`
            flex items-center gap-2 px-3 py-2.5 rounded-lg
            text-sm font-medium transition-all duration-200
            ${isCollapsed ? 'justify-center' : ''}
            ${isActive
              ? 'bg-primary/10 text-primary border-l-2 border-primary'
              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            }
          `}
          style={{ paddingLeft }}
        >
          <span className={iconSize}>{item.icon}</span>
          {!isCollapsed && <span className="flex-1 text-left">{item.label}</span>}
        </div>
      </Link>
    );
  }

  // Fallback (shouldn't happen)
  return null;
}
