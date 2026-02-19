'use client';

import { useEffect, useRef } from 'react';
import { ActionSuggestion } from '@/lib/api';
import { MarkdownContent } from './MarkdownContent';

interface StreamingMessageProps {
  content: string;
  isStreaming: boolean;
  toolsInProgress?: string[];
  actions?: ActionSuggestion[];
  onActionClick?: (action: ActionSuggestion) => void;
}

// Mapping des noms de tools en français
const TOOL_LABELS: Record<string, { label: string; icon: string }> = {
  get_summary: { label: 'Calcul du résumé', icon: '📊' },
  get_budget_status: { label: 'Analyse du budget', icon: '💰' },
  get_cashflow_forecast: { label: 'Prévision de trésorerie', icon: '📈' },
  get_transactions: { label: 'Récupération des transactions', icon: '📝' },
  get_spending_by_category: { label: 'Analyse par catégorie', icon: '🏷️' },
  search_transactions: { label: 'Recherche de transactions', icon: '🔍' },
  create_transaction: { label: 'Création de transaction', icon: '➕' },
  update_budget: { label: 'Mise à jour du budget', icon: '✏️' },
  get_goals: { label: 'Récupération des objectifs', icon: '🎯' },
};

export function StreamingMessage({
  content,
  isStreaming,
  toolsInProgress = [],
  actions,
  onActionClick,
}: StreamingMessageProps) {
  const contentRef = useRef<HTMLDivElement>(null);

  // Auto-scroll vers le bas pendant le streaming
  useEffect(() => {
    if (contentRef.current && isStreaming) {
      contentRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [content, isStreaming]);

  return (
    <div className="flex justify-start mb-4">
      <div className="bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-3 max-w-[85%] shadow-sm">
        {/* Header */}
        <div className="flex items-center gap-2 mb-2 pb-2 border-b border-border">
          <span className="text-lg">💰</span>
          <span className="text-xs font-medium text-muted-foreground">Mon CFO AI</span>
          {isStreaming && (
            <span className="ml-auto flex items-center gap-1">
              <span className="w-2 h-2 bg-green-500 dark:bg-green-400 rounded-full animate-pulse" />
              <span className="text-xs text-muted-foreground">En direct</span>
            </span>
          )}
        </div>

        {/* Tools en cours */}
        {toolsInProgress.length > 0 && (
          <div className="mb-3 space-y-2">
            {toolsInProgress.map((tool) => {
              const toolInfo = TOOL_LABELS[tool] || { label: tool, icon: '🔧' };
              return (
                <div
                  key={tool}
                  className="flex items-center gap-2 px-3 py-2 bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-800 rounded-lg text-sm"
                >
                  <span className="animate-spin text-blue-500 dark:text-blue-400">⏳</span>
                  <span className="text-blue-700 dark:text-blue-300">{toolInfo.icon} {toolInfo.label}...</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Contenu avec rendu Markdown */}
        <div ref={contentRef} className="relative">
          {content ? (
            <div className="relative">
              <MarkdownContent content={content} />
              {/* Curseur clignotant pendant le streaming */}
              {isStreaming && (
                <span className="inline-block w-0.5 h-4 bg-blue-500 dark:bg-blue-400 ml-0.5 animate-pulse align-middle" />
              )}
            </div>
          ) : (
            <span className="text-muted-foreground italic text-sm">
              {toolsInProgress.length > 0 ? 'Analyse en cours...' : 'Réflexion...'}
            </span>
          )}
        </div>

        {/* Actions suggérées (une fois le streaming terminé) */}
        {!isStreaming && actions && actions.length > 0 && (
          <div className="mt-4 pt-3 border-t border-border space-y-2">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide flex items-center gap-1">
              <span>💡</span> Actions suggérées
            </p>
            <div className="space-y-2">
              {actions.map((action, index) => (
                <StreamingActionCard
                  key={index}
                  action={action}
                  onClick={() => onActionClick?.(action)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface StreamingActionCardProps {
  action: ActionSuggestion;
  onClick?: () => void;
}

function StreamingActionCard({ action, onClick }: StreamingActionCardProps) {
  const typeConfig = {
    budget_suggestion: {
      bg: 'bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-950/50 border-blue-200 dark:border-blue-800',
      icon: '💰',
    },
    saving_tip: {
      bg: 'bg-green-50 dark:bg-green-950/30 hover:bg-green-100 dark:hover:bg-green-950/50 border-green-200 dark:border-green-800',
      icon: '💡',
    },
    warning: {
      bg: 'bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 border-amber-200 dark:border-amber-800',
      icon: '⚠️',
    },
    info: {
      bg: 'bg-secondary hover:bg-accent border-border',
      icon: 'ℹ️',
    },
  };

  const config = typeConfig[action.type] || typeConfig.info;

  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-3 rounded-xl border transition-all ${config.bg} group cursor-pointer`}
    >
      <div className="flex items-center gap-2">
        <span>{config.icon}</span>
        <span className="text-sm font-medium text-foreground">{action.label}</span>
        <span className="ml-auto text-muted-foreground/50 group-hover:text-muted-foreground">→</span>
      </div>
    </button>
  );
}

// Composant pour le placeholder de chargement initial
export function StreamingMessagePlaceholder() {
  return (
    <div className="flex justify-start mb-4">
      <div className="bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-4 max-w-[85%] shadow-sm">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border">
          <span className="text-lg">💰</span>
          <span className="text-xs font-medium text-muted-foreground">Mon CFO AI</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-1.5">
            <span
              className="w-2.5 h-2.5 bg-blue-500 dark:bg-blue-400 rounded-full animate-pulse"
              style={{ animationDelay: '0ms', animationDuration: '1s' }}
            />
            <span
              className="w-2.5 h-2.5 bg-blue-400 dark:bg-blue-300 rounded-full animate-pulse"
              style={{ animationDelay: '200ms', animationDuration: '1s' }}
            />
            <span
              className="w-2.5 h-2.5 bg-blue-300 dark:bg-blue-200 rounded-full animate-pulse"
              style={{ animationDelay: '400ms', animationDuration: '1s' }}
            />
          </div>
          <span className="text-sm text-muted-foreground">Connexion...</span>
        </div>
      </div>
    </div>
  );
}
