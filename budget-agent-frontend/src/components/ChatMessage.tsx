'use client';

import { ActionSuggestion } from '@/lib/api';
import { MarkdownContent } from './MarkdownContent';

interface ChatMessageProps {
  role: 'user' | 'assistant';
  content: string;
  actions?: ActionSuggestion[];
  isLoading?: boolean;
  onActionClick?: (action: ActionSuggestion) => void;
}

export function ChatMessage({ role, content, actions, isLoading, onActionClick }: ChatMessageProps) {
  const isUser = role === 'user';

  if (isLoading) {
    return (
      <div className="flex justify-start mb-4">
        <div className="bg-card border border-border rounded-2xl rounded-tl-sm px-4 py-4 max-w-[85%] shadow-sm">
          {/* Header identique aux autres messages */}
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border">
            <span className="text-lg">💰</span>
            <span className="text-xs font-medium text-muted-foreground">Mon CFO AI</span>
          </div>

          {/* Typing indicator avec animation fluide */}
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
            <span className="text-sm text-muted-foreground">Analyse en cours...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`
          rounded-2xl px-4 py-3 max-w-[85%] shadow-sm
          ${isUser
            ? 'bg-blue-600 dark:bg-blue-500 text-white rounded-tr-sm'
            : 'bg-card border border-border text-foreground rounded-tl-sm'
          }
        `}
      >
        {/* Avatar pour l'assistant */}
        {!isUser && (
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-border">
            <span className="text-lg">💰</span>
            <span className="text-xs font-medium text-muted-foreground">Mon CFO AI</span>
          </div>
        )}

        {/* Contenu du message */}
        {isUser ? (
          <div className="whitespace-pre-wrap text-sm leading-relaxed">
            {content}
          </div>
        ) : (
          <MarkdownContent content={content} />
        )}

        {/* Actions suggérées (seulement pour l'assistant) */}
        {!isUser && actions && actions.length > 0 && (
          <div className="mt-4 pt-3 border-t border-border space-y-2">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide flex items-center gap-1">
              <span>💡</span> Actions suggérées
            </p>
            <div className="space-y-2">
              {actions.map((action, index) => (
                <ActionCard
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

interface ActionCardProps {
  action: ActionSuggestion;
  onClick?: () => void;
}

function ActionCard({ action, onClick }: ActionCardProps) {
  const typeConfig = {
    budget_suggestion: {
      bg: 'bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-950/50 border-blue-200 dark:border-blue-800',
      icon: '💰',
      iconBg: 'bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400',
      label: 'Budget',
    },
    saving_tip: {
      bg: 'bg-green-50 dark:bg-green-950/30 hover:bg-green-100 dark:hover:bg-green-950/50 border-green-200 dark:border-green-800',
      icon: '💡',
      iconBg: 'bg-green-100 dark:bg-green-900/50 text-green-600 dark:text-green-400',
      label: 'Épargne',
    },
    warning: {
      bg: 'bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-950/50 border-amber-200 dark:border-amber-800',
      icon: '⚠️',
      iconBg: 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400',
      label: 'Attention',
    },
    info: {
      bg: 'bg-secondary hover:bg-accent border-border',
      icon: 'ℹ️',
      iconBg: 'bg-muted text-muted-foreground',
      label: 'Info',
    },
  };

  const config = typeConfig[action.type] || typeConfig.info;

  return (
    <button
      onClick={onClick}
      className={`
        w-full text-left p-3 rounded-xl border transition-all
        ${config.bg}
        group cursor-pointer
      `}
    >
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className={`w-8 h-8 rounded-lg ${config.iconBg} flex items-center justify-center text-sm shrink-0`}>
          {config.icon}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-medium text-muted-foreground uppercase">{config.label}</span>
            {action.category && (
              <span className="text-xs bg-card dark:bg-card px-2 py-0.5 rounded-full text-muted-foreground border border-border">
                {action.category}
              </span>
            )}
          </div>
          <p className="text-sm font-medium text-foreground leading-snug">
            {action.label}
          </p>
          {action.suggestedAmount && (
            <p className="text-xs text-muted-foreground mt-1">
              Montant suggéré : <span className="font-semibold">{action.suggestedAmount} €</span>
            </p>
          )}
        </div>

        {/* Arrow */}
        <div className="text-muted-foreground/50 group-hover:text-muted-foreground transition-colors shrink-0">
          →
        </div>
      </div>

      {/* Apply later hint */}
      <div className="mt-2 pt-2 border-t border-dashed border-border">
        <span className="text-xs text-muted-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
          Cliquer pour appliquer cette suggestion
        </span>
      </div>
    </button>
  );
}
