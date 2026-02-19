'use client';

import { useMemo, useState, useEffect } from 'react';
import { AppLayout } from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/hooks/useTranslation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

interface CategoryBudgetCard {
  category: string;
  icon: string;
  budget: number;
  spent: number;
  remaining: number;
  percentage: number;
  transactions: number;
}

type AlertLevel = 'none' | 'warning' | 'critical';

function getAlertLevel(percentage: number): AlertLevel {
  if (percentage >= 100) return 'critical';
  if (percentage >= 80) return 'warning';
  return 'none';
}

export default function BudgetPage() {
  const { user } = useAuth();
  const { formatAmount } = useSettings();
  const { language } = useTranslation();
  const userId = user?.id || DEMO_USER_ID;

  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudgetCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAlertsOnly, setShowAlertsOnly] = useState(false);

  useEffect(() => {
    loadCategoryBudgets();
  }, [userId]);

  const loadCategoryBudgets = async () => {
    try {
      setIsLoading(true);
      // TODO: Replace with real API call(s)
      // - budgets: GET /api/budget?userId=...
      // - spending: aggregate from /api/transactions?userId=...&period=this_month

      // Fake data
      const fakeData: CategoryBudgetCard[] = [
        { category: 'Restaurants', icon: '🍽️', budget: 300, spent: 245, remaining: 55, percentage: 81.7, transactions: 12 },
        { category: 'Courses', icon: '🛒', budget: 400, spent: 320, remaining: 80, percentage: 80, transactions: 8 },
        { category: 'Transport', icon: '🚗', budget: 200, spent: 180, remaining: 20, percentage: 90, transactions: 15 },
        { category: 'Loisirs', icon: '🎮', budget: 250, spent: 150, remaining: 100, percentage: 60, transactions: 5 },
        { category: 'Abonnements', icon: '📱', budget: 150, spent: 155, remaining: -5, percentage: 103.3, transactions: 4 },
        { category: 'Shopping', icon: '🛍️', budget: 200, spent: 120, remaining: 80, percentage: 60, transactions: 3 },
      ];

      setTimeout(() => {
        setCategoryBudgets(fakeData);
        setIsLoading(false);
      }, 500);
    } catch (error) {
      console.error('Erreur chargement budgets:', error);
      setIsLoading(false);
    }
  };

  const filteredCategoryBudgets = useMemo(() => {
    if (!showAlertsOnly) return categoryBudgets;
    return categoryBudgets.filter((c) => getAlertLevel(c.percentage) !== 'none');
  }, [categoryBudgets, showAlertsOnly]);

  const alertCount = useMemo(
    () => categoryBudgets.filter((c) => getAlertLevel(c.percentage) !== 'none').length,
    [categoryBudgets]
  );

  return (
    <AppLayout>
      <div className="min-h-screen bg-background p-4 sm:p-6 lg:p-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
              <div>
                <h1 className="text-3xl font-bold text-foreground mb-2">
                  📊 {language === 'en' ? 'Budget Overview' : 'Vue d\'ensemble des budgets'}
                </h1>
                <p className="text-muted-foreground">
                  {language === 'en'
                    ? 'All categories with budget, spending, remaining and alerts'
                    : 'Toutes tes catégories avec budget, dépenses, restant et alertes'}
                </p>
              </div>

              {/* Alerts-only toggle */}
              <div className="flex items-center gap-3 bg-card border border-border rounded-xl px-4 py-3">
                <div className="text-sm">
                  <p className="font-medium text-foreground">
                    {language === 'en' ? 'Alerts' : 'Alertes'}{' '}
                    <span className="text-muted-foreground">({alertCount})</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {language === 'en' ? 'Show only categories with alerts' : 'Afficher uniquement les alertes'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAlertsOnly((v) => !v)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    showAlertsOnly ? 'bg-blue-600 dark:bg-blue-500' : 'bg-muted'
                  }`}
                  aria-pressed={showAlertsOnly}
                  aria-label={language === 'en' ? 'Toggle alerts-only' : 'Basculer mode alertes'}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                      showAlertsOnly ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
            </div>
          ) : categoryBudgets.length === 0 ? (
            <div className="bg-card rounded-xl p-12 text-center border border-border">
              <span className="text-6xl mb-4 block">💰</span>
              <h2 className="text-xl font-semibold text-foreground mb-2">
                {language === 'en' ? 'No budgets yet' : 'Aucun budget défini'}
              </h2>
              <p className="text-muted-foreground mb-6">
                {language === 'en'
                  ? 'Create your first budget to start tracking your spending.'
                  : 'Crée ton premier budget pour commencer à suivre tes dépenses.'}
              </p>
              <a
                href="/budget/create"
                className="inline-block px-6 py-3 bg-blue-600 dark:bg-blue-500 text-white rounded-xl hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
              >
                {language === 'en' ? 'Create Budget' : 'Créer un budget'}
              </a>
            </div>
          ) : (
            <>
              {showAlertsOnly && filteredCategoryBudgets.length === 0 ? (
                <div className="bg-card rounded-xl p-12 text-center border border-border">
                  <span className="text-6xl mb-4 block">✅</span>
                  <h2 className="text-xl font-semibold text-foreground mb-2">
                    {language === 'en' ? 'No alerts' : 'Aucune alerte'}
                  </h2>
                  <p className="text-muted-foreground">
                    {language === 'en'
                      ? 'All categories are within safe limits.'
                      : 'Toutes les catégories sont dans des limites de sécurité.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredCategoryBudgets.map((cat) => {
                    const level = getAlertLevel(cat.percentage);
                    const badge =
                      level === 'critical'
                        ? { text: language === 'en' ? 'Critical' : 'Critique', cls: 'bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-400' }
                        : level === 'warning'
                          ? { text: language === 'en' ? 'Warning' : 'Attention', cls: 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400' }
                          : null;

                    const barCls =
                      cat.percentage >= 100 ? 'bg-red-500' : cat.percentage >= 80 ? 'bg-amber-500' : 'bg-green-500';

                    return (
                      <div
                        key={cat.category}
                        className="bg-card rounded-xl p-6 border border-border hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-center gap-3 mb-4">
                          <span className="text-3xl">{cat.icon}</span>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-foreground">{cat.category}</h3>
                              {badge && (
                                <span className={`px-2 py-1 text-xs font-medium rounded ${badge.cls}`}>
                                  {badge.text}
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {cat.transactions} {language === 'en' ? 'transactions' : 'transactions'}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{language === 'en' ? 'Budget' : 'Budget'}</span>
                            <span className="font-medium text-foreground">{formatAmount(cat.budget, false)}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{language === 'en' ? 'Spent' : 'Dépensé'}</span>
                            <span className="font-medium text-foreground">{formatAmount(cat.spent, false)}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{language === 'en' ? 'Remaining' : 'Restant'}</span>
                            <span
                              className={`font-medium ${
                                cat.remaining < 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'
                              }`}
                            >
                              {formatAmount(cat.remaining, false)}
                            </span>
                          </div>

                          <div className="pt-2">
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-muted-foreground">{cat.percentage.toFixed(1)}%</span>
                              <span className="text-muted-foreground">100%</span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-2">
                              <div
                                className={`h-2 rounded-full transition-all ${barCls}`}
                                style={{ width: `${Math.min(cat.percentage, 100)}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
