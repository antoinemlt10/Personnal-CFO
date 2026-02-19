'use client';

import { useEffect, useRef } from 'react';
import {
  type CategoryInsight,
  getCategoryInsight,
  get503020RuleExplanation,
} from '@/lib/simulationUtils';

interface CategoryInsightDrawerProps {
  categoryId: string | null;
  isOpen: boolean;
  onClose: () => void;
  currentAmount?: number;
  recommendedAmount?: number;
  income?: number;
  language?: 'fr' | 'en';
  formatAmount: (amount: number, showDecimals?: boolean) => string;
}

export function CategoryInsightDrawer({
  categoryId,
  isOpen,
  onClose,
  currentAmount = 0,
  recommendedAmount = 0,
  income = 0,
  language = 'fr',
  formatAmount,
}: CategoryInsightDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      // Prevent body scroll
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  // Close when clicking outside
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  if (!isOpen || !categoryId) return null;

  const insight = getCategoryInsight(categoryId);
  const ruleExplanation = get503020RuleExplanation(language);

  if (!insight) {
    return null;
  }

  // Calculate percentages
  const currentPercent = income > 0 ? (currentAmount / income) * 100 : 0;
  const recommendedPercent = income > 0 ? (recommendedAmount / income) * 100 : 0;
  const isOverBudget = currentAmount > recommendedAmount;
  const difference = currentAmount - recommendedAmount;

  // 50/30/20 category colors and labels
  const ruleCategoryInfo = {
    needs: {
      color: 'blue',
      label: language === 'fr' ? 'Besoins (50%)' : 'Needs (50%)',
      description: language === 'fr'
        ? 'Cette catégorie fait partie des besoins essentiels, qui devraient représenter environ 50% de vos revenus.'
        : 'This category is part of essential needs, which should be about 50% of your income.',
    },
    wants: {
      color: 'purple',
      label: language === 'fr' ? 'Envies (30%)' : 'Wants (30%)',
      description: language === 'fr'
        ? 'Cette catégorie fait partie des envies, qui devraient représenter environ 30% de vos revenus.'
        : 'This category is part of wants, which should be about 30% of your income.',
    },
    savings: {
      color: 'green',
      label: language === 'fr' ? 'Épargne (20%)' : 'Savings (20%)',
      description: language === 'fr'
        ? 'Cette catégorie correspond à l\'épargne, qui devrait représenter au moins 20% de vos revenus.'
        : 'This category is savings, which should be at least 20% of your income.',
    },
  };

  const ruleCategory = ruleCategoryInfo[insight.rule5030_20Category];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      onClick={handleBackdropClick}
    >
      <div
        ref={drawerRef}
        className="bg-white w-full max-w-md h-full overflow-y-auto shadow-2xl animate-slide-in-right"
      >
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-5 py-4 z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-2xl">
                {getCategoryIcon(categoryId)}
              </span>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {insight.name}
                </h2>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                    ruleCategory.color === 'blue'
                      ? 'bg-blue-100 text-blue-700'
                      : ruleCategory.color === 'purple'
                      ? 'bg-purple-100 text-purple-700'
                      : 'bg-green-100 text-green-700'
                  }`}
                >
                  {ruleCategory.label}
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <div className="p-5 space-y-6">
          {/* Current vs Recommended */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-medium text-gray-700">
              {language === 'fr' ? 'Votre situation' : 'Your situation'}
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500">
                  {language === 'fr' ? 'Budget actuel' : 'Current budget'}
                </p>
                <p className={`text-lg font-semibold ${isOverBudget ? 'text-red-600' : 'text-gray-900'}`}>
                  {formatAmount(currentAmount, false)}
                </p>
                <p className="text-xs text-gray-400">
                  {Math.round(currentPercent)}% {language === 'fr' ? 'du revenu' : 'of income'}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">
                  {language === 'fr' ? 'Budget recommandé' : 'Recommended'}
                </p>
                <p className="text-lg font-semibold text-green-600">
                  {formatAmount(recommendedAmount, false)}
                </p>
                <p className="text-xs text-gray-400">
                  {Math.round(recommendedPercent)}% {language === 'fr' ? 'du revenu' : 'of income'}
                </p>
              </div>
            </div>

            {/* Difference indicator */}
            <div
              className={`flex items-center justify-between px-3 py-2 rounded-lg ${
                isOverBudget
                  ? 'bg-red-50 border border-red-200'
                  : difference < 0
                  ? 'bg-green-50 border border-green-200'
                  : 'bg-gray-100 border border-gray-200'
              }`}
            >
              <span className="text-sm text-gray-600">
                {language === 'fr' ? 'Différence' : 'Difference'}
              </span>
              <span
                className={`text-sm font-semibold ${
                  isOverBudget ? 'text-red-600' : difference < 0 ? 'text-green-600' : 'text-gray-600'
                }`}
              >
                {difference > 0 ? '+' : ''}{formatAmount(difference, false)}
              </span>
            </div>

            {/* Benchmark bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-gray-500">
                <span>{insight.benchmarkRange.min}%</span>
                <span className="font-medium">{insight.targetPercentage}</span>
                <span>{insight.benchmarkRange.max}%</span>
              </div>
              <div className="h-2 bg-gray-200 rounded-full overflow-hidden relative">
                {/* Target zone */}
                <div
                  className="absolute h-full bg-green-200"
                  style={{
                    left: `${(insight.benchmarkRange.min / 50) * 100}%`,
                    width: `${((insight.benchmarkRange.max - insight.benchmarkRange.min) / 50) * 100}%`,
                  }}
                />
                {/* Current position marker */}
                <div
                  className={`absolute top-0 bottom-0 w-1 rounded ${
                    currentPercent > insight.benchmarkRange.max
                      ? 'bg-red-500'
                      : currentPercent < insight.benchmarkRange.min
                      ? 'bg-amber-500'
                      : 'bg-green-600'
                  }`}
                  style={{
                    left: `${Math.min(currentPercent / 50 * 100, 98)}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <h3 className="text-sm font-medium text-gray-900 mb-2">
              {language === 'fr' ? 'Comprendre cette catégorie' : 'Understanding this category'}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              {insight.description}
            </p>
          </div>

          {/* 50/30/20 Rule Context */}
          <div className={`rounded-xl p-4 ${
            ruleCategory.color === 'blue'
              ? 'bg-blue-50 border border-blue-200'
              : ruleCategory.color === 'purple'
              ? 'bg-purple-50 border border-purple-200'
              : 'bg-green-50 border border-green-200'
          }`}>
            <div className="flex items-start gap-3">
              <span className="text-xl">📐</span>
              <div>
                <h4 className={`text-sm font-medium ${
                  ruleCategory.color === 'blue'
                    ? 'text-blue-800'
                    : ruleCategory.color === 'purple'
                    ? 'text-purple-800'
                    : 'text-green-800'
                }`}>
                  {ruleExplanation.title}
                </h4>
                <p className={`text-xs mt-1 ${
                  ruleCategory.color === 'blue'
                    ? 'text-blue-600'
                    : ruleCategory.color === 'purple'
                    ? 'text-purple-600'
                    : 'text-green-600'
                }`}>
                  {ruleCategory.description}
                </p>
              </div>
            </div>
          </div>

          {/* Tips */}
          <div>
            <h3 className="text-sm font-medium text-gray-900 mb-3">
              {language === 'fr' ? 'Conseils pratiques' : 'Practical tips'}
            </h3>
            <ul className="space-y-2">
              {insight.tips.map((tip, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-gray-600">
                  <span className="text-blue-500 mt-0.5">•</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 50/30/20 Rule Summary */}
          <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-4 border border-gray-200">
            <h3 className="text-sm font-medium text-gray-900 mb-3">
              {ruleExplanation.title}
            </h3>
            <p className="text-xs text-gray-500 mb-3">
              {ruleExplanation.description}
            </p>
            <div className="space-y-2">
              {ruleExplanation.categories.map((cat, idx) => (
                <div
                  key={idx}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg ${
                    idx === 0
                      ? 'bg-blue-50'
                      : idx === 1
                      ? 'bg-purple-50'
                      : 'bg-green-50'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${
                        idx === 0
                          ? 'bg-blue-500'
                          : idx === 1
                          ? 'bg-purple-500'
                          : 'bg-green-500'
                      }`}
                    >
                      {cat.percentage.replace('%', '')}
                    </span>
                    <span className="text-sm font-medium text-gray-700">{cat.name}</span>
                  </div>
                  <span className="text-xs text-gray-500">{cat.description}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes slide-in-right {
          from {
            transform: translateX(100%);
          }
          to {
            transform: translateX(0);
          }
        }
        .animate-slide-in-right {
          animation: slide-in-right 0.3s ease-out;
        }
      `}</style>
    </div>
  );
}

/**
 * Get icon for a category
 */
function getCategoryIcon(categoryId: string): string {
  const icons: Record<string, string> = {
    loyer: '🏠',
    rent: '🏠',
    courses: '🛒',
    groceries: '🛒',
    transport: '🚗',
    abonnements: '📱',
    subscriptions: '📱',
    restaurants: '🍽️',
    loisirs: '🎉',
    leisure: '🎉',
    epargne: '💰',
    savings: '💰',
    autres: '📦',
    others: '📦',
  };
  return icons[categoryId.toLowerCase()] || '📦';
}
