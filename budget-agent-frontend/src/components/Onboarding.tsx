'use client';

import { useEffect, useState, useMemo } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/hooks/useTranslation';

interface OnboardingProps {
  userId?: string;
  onGetStarted?: () => void;
  onExampleClick?: (message: string) => void;
}

interface SummaryData {
  summary: string;
  hasData: boolean;
  stats?: {
    totalTransactions: number;
    monthlyAvgExpenses: number;
    topCategory: string | null;
  };
}

export function Onboarding({ userId, onGetStarted, onExampleClick }: OnboardingProps) {
  const [summaryData, setSummaryData] = useState<SummaryData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { settings, formatAmount } = useSettings();
  const { t, language } = useTranslation();

  // Exemples de questions avec traductions
  const EXAMPLE_QUESTIONS_WITH_DATA = useMemo(() => [
    t.quickQuestions.endOfMonth,
    t.quickQuestions.mySavings,
  ], [t, language]);

  const EXAMPLE_QUESTIONS_NO_DATA = useMemo(() => [
    t.quickQuestions.whereMoneyGoes,
    t.quickQuestions.restaurantBudget,
  ], [t, language]);

  useEffect(() => {
    const fetchSummary = async () => {
      if (!userId) {
        setIsLoading(false);
        return;
      }

      try {
        const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
        const response = await fetch(`${API_URL}/api/agent/generate-summary`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, currency: settings.currency }),
        });

        if (response.ok) {
          const data = await response.json();
          setSummaryData(data);
        } else {
          // Si l'API retourne une erreur, on continue sans résumé (mode démo)
          console.warn('Impossible de charger le résumé, utilisation du mode démo');
        }
      } catch (error) {
        console.error('Erreur fetch summary:', error);
        // En cas d'erreur, on continue sans résumé (mode démo)
      } finally {
        setIsLoading(false);
      }
    };

    fetchSummary();
  }, [userId, settings.currency]);

  const handleExampleClick = (question: string) => {
    if (onExampleClick) {
      onExampleClick(question);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="bg-card rounded-2xl p-6 mb-6 border border-border">
        <div className="animate-pulse">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-muted rounded-full" />
            <div>
              <div className="h-6 w-48 bg-muted rounded mb-2" />
              <div className="h-4 w-32 bg-muted rounded" />
            </div>
          </div>
          <div className="h-20 bg-muted rounded-xl" />
        </div>
      </div>
    );
  }

  // Onboarding personnalisé avec données
  if (summaryData?.hasData) {
    return (
      <div className="bg-card rounded-2xl p-6 mb-6 border border-border shadow-sm">
        {/* Header personnalisé */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 bg-green-600 dark:bg-green-500 rounded-full flex items-center justify-center text-2xl">
            👋
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">
              {t.onboarding.welcomeBack}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t.onboarding.yourSituation}
            </p>
          </div>
        </div>

        {/* Résumé personnalisé généré par LLM */}
        <div className="bg-card rounded-xl p-4 mb-4 border border-green-200 dark:border-green-800">
          <p className="text-foreground leading-relaxed">
            {summaryData.summary}
          </p>
        </div>

        {/* Stats rapides */}
        {summaryData.stats && (
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="bg-card rounded-lg p-3 text-center border border-green-200 dark:border-green-800">
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                {summaryData.stats.totalTransactions}
              </p>
              <p className="text-xs text-muted-foreground">{t.onboarding.transactions}</p>
            </div>
            <div className="bg-card rounded-lg p-3 text-center border border-green-200 dark:border-green-800">
              <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                {summaryData.stats.monthlyAvgExpenses && !isNaN(summaryData.stats.monthlyAvgExpenses)
                  ? formatAmount(summaryData.stats.monthlyAvgExpenses, false)
                  : '—'}
              </p>
              <p className="text-xs text-muted-foreground">{t.onboarding.avgExpenses}</p>
            </div>
            <div className="bg-card rounded-lg p-3 text-center border border-green-200 dark:border-green-800">
              <p className="text-lg font-bold text-purple-600 dark:text-purple-400 capitalize">
                {summaryData.stats.topCategory || '—'}
              </p>
              <p className="text-xs text-muted-foreground">{t.onboarding.topCategory}</p>
            </div>
          </div>
        )}

        {/* CTA */}
        {onGetStarted && (
          <button
            onClick={onGetStarted}
            className="w-full py-3 bg-green-600 dark:bg-green-500 text-white font-medium rounded-xl hover:bg-green-700 dark:hover:bg-green-600 active:scale-[0.98] transition-all shadow-md hover:shadow-lg"
          >
            {t.onboarding.continueChatting}
          </button>
        )}

        {/* Exemples cliquables */}
        <div className="mt-4 text-center">
          <p className="text-xs text-muted-foreground mb-2">
            💡 {t.onboarding.quickQuestions}
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            {EXAMPLE_QUESTIONS_WITH_DATA.map((question) => (
              <button
                key={question}
                onClick={() => handleExampleClick(question)}
                className="text-xs text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-300 hover:underline cursor-pointer bg-card/50 px-3 py-1.5 rounded-full border border-green-200 dark:border-green-800 hover:border-green-400 dark:hover:border-green-600 transition-all"
              >
                "{question}"
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Onboarding standard (nouvel utilisateur sans données)
  return (
    <div className="bg-card rounded-2xl p-6 mb-6 border border-border shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-12 h-12 bg-blue-600 dark:bg-blue-500 rounded-full flex items-center justify-center text-2xl">
          💰
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t.onboarding.welcomeTitle}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t.onboarding.welcomeSubtitle}
          </p>
        </div>
      </div>

      {/* Description */}
      <p className="text-foreground mb-4">
        {t.onboarding.welcomeDescription}
      </p>

      {/* Checklist avec icônes métier */}
      <div className="bg-secondary rounded-xl p-4 mb-4 border border-border">
        <p className="text-sm font-medium text-muted-foreground mb-3">{t.onboarding.whatIDo}</p>
        <ul className="space-y-3">
          <li className="flex items-center gap-3 text-foreground">
            <span className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center text-lg">
              📊
            </span>
            <span>{t.onboarding.feature1}</span>
          </li>
          <li className="flex items-center gap-3 text-foreground">
            <span className="w-8 h-8 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center text-lg">
              💡
            </span>
            <span>{t.onboarding.feature2}</span>
          </li>
          <li className="flex items-center gap-3 text-foreground">
            <span className="w-8 h-8 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center text-lg">
              ✅
            </span>
            <span>{t.onboarding.feature3}</span>
          </li>
        </ul>
      </div>

      {/* CTA */}
      {onGetStarted && (
        <button
          onClick={onGetStarted}
          className="w-full py-3 bg-blue-600 dark:bg-blue-500 text-white font-medium rounded-xl hover:bg-blue-700 dark:hover:bg-blue-600 active:scale-[0.98] transition-all shadow-md hover:shadow-lg"
        >
          {t.onboarding.getStarted}
        </button>
      )}

      {/* Exemples cliquables */}
      <div className="mt-4 text-center">
        <p className="text-xs text-muted-foreground mb-2">
          💡 {t.onboarding.tryQuestion}
        </p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center">
          {EXAMPLE_QUESTIONS_NO_DATA.map((question) => (
            <button
              key={question}
              onClick={() => handleExampleClick(question)}
              className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline cursor-pointer bg-card/50 px-3 py-1.5 rounded-full border border-blue-200 dark:border-blue-800 hover:border-blue-400 dark:hover:border-blue-600 transition-all"
            >
              "{question}"
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
