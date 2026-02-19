'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSettings } from '@/context/SettingsContext';

interface Suggestion {
  id: string;
  text: string;
  icon: string;
  type: 'neutral' | 'warning' | 'opportunity';
  priority: number;
  context?: string;
}

interface SuggestionsContext {
  net: number;
  income: number;
  expenses: number;
  daysRemaining: number;
  topCategory?: string;
  topCategoryAmount?: number;
  timeContext?: {
    isWeekend: boolean;
    isMorning: boolean;
    isEvening: boolean;
  };
}

interface ContextualSuggestionsProps {
  userId: string;
  onSuggestionClick?: (suggestion: Suggestion) => void;
}

const TYPE_STYLES = {
  neutral: {
    bg: 'bg-gradient-to-r from-blue-50 to-indigo-50 hover:from-blue-100 hover:to-indigo-100',
    border: 'border-blue-200/50',
    text: 'text-blue-800',
    iconBg: 'bg-blue-100',
    glow: 'hover:shadow-blue-200/50',
  },
  warning: {
    bg: 'bg-gradient-to-r from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100',
    border: 'border-amber-200/50',
    text: 'text-amber-800',
    iconBg: 'bg-amber-100',
    glow: 'hover:shadow-amber-200/50',
  },
  opportunity: {
    bg: 'bg-gradient-to-r from-green-50 to-emerald-50 hover:from-green-100 hover:to-emerald-100',
    border: 'border-green-200/50',
    text: 'text-green-800',
    iconBg: 'bg-green-100',
    glow: 'hover:shadow-green-200/50',
  },
};

export function ContextualSuggestions({ userId, onSuggestionClick }: ContextualSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [context, setContext] = useState<SuggestionsContext | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isVisible, setIsVisible] = useState(false);
  const { settings } = useSettings();

  const fetchSuggestions = useCallback(async () => {
    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
      const response = await fetch(
        `${API_URL}/api/suggestions?userId=${userId}&currency=${settings.currency}`
      );

      if (response.ok) {
        const data = await response.json();
        setSuggestions(data.suggestions || []);
        setContext(data.context || null);
        // Animation d'apparition
        setTimeout(() => setIsVisible(true), 100);
      }
    } catch (error) {
      console.error('Erreur fetch suggestions:', error);
    } finally {
      setIsLoading(false);
    }
  }, [userId, settings.currency]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const handleClick = (suggestion: Suggestion) => {
    if (onSuggestionClick) {
      onSuggestionClick(suggestion);
    }
  };

  // Ne rien afficher si pas de suggestions ou en cours de chargement
  if (isLoading || suggestions.length === 0) {
    return null;
  }

  return (
    <div
      className={`mb-6 transition-all duration-500 ease-out ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
      }`}
    >
      {/* Header avec contexte */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-lg">💡</span>
          <span className="text-sm font-medium text-foreground">Suggestions pour toi</span>
        </div>
        {context && context.daysRemaining <= 7 && (
          <span className="text-xs text-muted-foreground bg-secondary px-2 py-1 rounded-full">
            J-{context.daysRemaining}
          </span>
        )}
      </div>

      {/* Grille de suggestions */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {suggestions.map((suggestion, index) => {
          const styles = TYPE_STYLES[suggestion.type];
          return (
            <button
              key={suggestion.id}
              onClick={() => handleClick(suggestion)}
              className={`
                group relative flex flex-col items-start p-4 rounded-2xl border
                transition-all duration-300 ease-out cursor-pointer
                ${styles.bg} ${styles.border} ${styles.glow}
                hover:shadow-lg hover:-translate-y-1 active:scale-[0.98]
              `}
              style={{
                animationDelay: `${index * 100}ms`,
              }}
            >
              {/* Indicateur de priorité pour les avertissements */}
              {suggestion.type === 'warning' && (
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-amber-400 rounded-full animate-pulse" />
              )}

              {/* Icône avec fond */}
              <div className={`w-10 h-10 ${styles.iconBg} rounded-xl flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}>
                <span className="text-xl">{suggestion.icon}</span>
              </div>

              {/* Texte principal */}
              <span className={`text-sm font-medium ${styles.text} text-left leading-snug`}>
                {suggestion.text}
              </span>

              {/* Contexte additionnel */}
              {suggestion.context && (
                <span className="mt-2 text-xs text-muted-foreground bg-card/50 px-2 py-0.5 rounded-full">
                  {suggestion.context}
                </span>
              )}

              {/* Flèche d'action */}
              <div className="absolute bottom-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="text-muted-foreground group-hover:text-foreground">→</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
