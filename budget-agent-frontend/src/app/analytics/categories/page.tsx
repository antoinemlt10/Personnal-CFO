'use client';

import { useState, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { useTheme } from 'next-themes';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { AppLayout } from '@/components/AppLayout';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

// Couleurs pour les catégories
const CATEGORY_COLORS = [
  '#3B82F6', // blue
  '#10B981', // green
  '#F59E0B', // amber
  '#EF4444', // red
  '#8B5CF6', // purple
  '#EC4899', // pink
];

// Labels français pour les catégories
const CATEGORY_LABELS: Record<string, string> = {
  loyer: 'Loyer',
  courses: 'Courses',
  restaurants: 'Restaurants',
  transport: 'Transport',
  factures: 'Factures',
  loisirs: 'Loisirs',
  sante: 'Santé',
  abonnements: 'Abonnements',
  shopping: 'Shopping',
  autres: 'Autres',
};

interface CategoryData {
  category: string;
  total: number;
  percentage: number;
}

interface CategoryTrend {
  category: string;
  thisMonth: number;
  lastMonth: number;
  change: number;
}

const PERIOD_OPTIONS = [
  { value: 'this_month', label: 'Ce mois' },
  { value: 'last_month', label: 'Mois dernier' },
  { value: 'last_3_months', label: '3 derniers mois' },
];

export default function AnalyticsCategoriesPage() {
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [trends, setTrends] = useState<CategoryTrend[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState('this_month');
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const { user } = useAuth();
  const { settings, formatAmount } = useSettings();
  const userId = user?.id || DEMO_USER_ID;
  const currencySymbol = settings.currency === 'EUR' ? '€' : settings.currency === 'USD' ? '$' : settings.currency === 'GBP' ? '£' : settings.currency;

  // Couleurs pour les graphiques selon le thème
  const chartColors = {
    grid: isDark ? 'rgb(71 85 105)' : 'rgb(226 232 240)',
    text: isDark ? 'rgb(203 213 225)' : 'rgb(71 85 105)',
    tooltipBg: isDark ? 'rgb(15 23 42)' : 'rgb(255 255 255)',
    tooltipBorder: isDark ? 'rgb(51 65 85)' : 'rgb(226 232 240)',
    tooltipText: isDark ? 'rgb(241 245 249)' : 'rgb(15 23 42)',
  };

  // Charge les données
  useEffect(() => {
    async function loadData() {
      try {
        setIsLoading(true);
        setError(null);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        // Charge les catégories pour la période sélectionnée
        const categoriesRes = await fetch(
          `${API_URL}/api/analytics/categories?userId=${userId}&period=${selectedPeriod}`,
          { signal: controller.signal }
        );

        clearTimeout(timeoutId);

        if (!categoriesRes.ok) {
          const errorData = await categoriesRes.json().catch(() => ({ error: 'Erreur de chargement' }));
          throw new Error(errorData.error || `Erreur ${categoriesRes.status}`);
        }

        const categoriesData = await categoriesRes.json();

        if (categoriesData.error) {
          throw new Error(categoriesData.error);
        }

        setCategories(categoriesData.categories || []);

        // Charge les tendances (comparaison avec le mois dernier)
        if (selectedPeriod === 'this_month') {
          try {
            const lastMonthRes = await fetch(
              `${API_URL}/api/analytics/categories?userId=${userId}&period=last_month`,
              { signal: controller.signal }
            );

            if (lastMonthRes.ok) {
              const lastMonthData = await lastMonthRes.json();
              const lastMonthCategories = (lastMonthData.categories || []) as CategoryData[];

              // Calcule les tendances
              const trendsData: CategoryTrend[] = categoriesData.categories.map((cat: CategoryData) => {
                const lastMonthCat = lastMonthCategories.find((c) => c.category === cat.category);
                const lastMonthTotal = lastMonthCat?.total || 0;
                const change = lastMonthTotal > 0
                  ? Math.round(((cat.total - lastMonthTotal) / lastMonthTotal) * 100)
                  : cat.total > 0 ? 100 : 0;

                return {
                  category: cat.category,
                  thisMonth: cat.total,
                  lastMonth: lastMonthTotal,
                  change,
                };
              });

              setTrends(trendsData);
            }
          } catch (err) {
            console.warn('Impossible de charger les tendances:', err);
            // On continue sans les tendances
          }
        }
      } catch (error) {
        console.error('Erreur chargement categories:', error);
        const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
        
        if (errorMessage.includes('aborted') || errorMessage.includes('Timeout')) {
          setError('Timeout: Le serveur met trop de temps à répondre');
        } else if (errorMessage.includes('fetch')) {
          setError('Impossible de se connecter au serveur');
        } else {
          setError(`Impossible de charger les données: ${errorMessage}`);
        }
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [userId, selectedPeriod]);

  const pieData = categories.map((cat) => ({
    name: CATEGORY_LABELS[cat.category] || cat.category,
    value: cat.total,
    percentage: cat.percentage,
  }));

  const barData = categories.map((cat) => ({
    name: CATEGORY_LABELS[cat.category] || cat.category,
    total: cat.total,
    percentage: cat.percentage,
  }));

  return (
    <AppLayout>
      <div className="bg-background min-h-full">
        {/* Page header */}
        <div className="bg-card border-b border-border px-4 sm:px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
                <span>📉</span> Analyses par catégorie
              </h1>
              <p className="text-sm text-muted-foreground">Détails de tes dépenses par catégorie</p>
            </div>

            {/* Sélecteur de période */}
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-4 py-2 text-sm font-medium text-foreground bg-background border border-input rounded-lg hover:bg-accent focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 cursor-pointer"
            >
              {PERIOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value} className="text-foreground">
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* Erreur */}
          {error && (
            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl p-4">
              <p className="text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* Graphiques */}
          {!error && (
            <>
              {/* Graphiques : Camembert et Barres */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Camembert */}
                <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
                  <h2 className="text-lg font-semibold text-foreground mb-4">
                    Répartition par catégorie
                  </h2>

                  {isLoading ? (
                    <div className="h-[300px] flex items-center justify-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400" />
                    </div>
                  ) : pieData.length === 0 ? (
                    <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                      Pas de dépenses pour cette période
                    </div>
                  ) : (
                    <>
                      <div className="h-[250px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={pieData}
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={100}
                              paddingAngle={2}
                              dataKey="value"
                            >
                              {pieData.map((entry, index) => (
                                <Cell
                                  key={`cell-${index}`}
                                  fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                                />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(value: number | undefined) => formatAmount(value || 0)}
                              contentStyle={{
                                backgroundColor: chartColors.tooltipBg,
                                border: `1px solid ${chartColors.tooltipBorder}`,
                                borderRadius: '12px',
                                color: chartColors.tooltipText,
                              }}
                              itemStyle={{ color: chartColors.tooltipText }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Légende */}
                      <div className="flex flex-wrap gap-3 justify-center mt-4">
                        {pieData.map((cat, index) => (
                          <div key={cat.name} className="flex items-center gap-1.5 text-xs">
                            <div
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}
                            />
                            <span className="text-foreground">{cat.name}</span>
                            <span className="text-muted-foreground">({cat.percentage}%)</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>

                {/* Barres horizontales */}
                <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
                  <h2 className="text-lg font-semibold text-foreground mb-4">
                    Montants par catégorie
                  </h2>

                  {isLoading ? (
                    <div className="h-[300px] flex items-center justify-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400" />
                    </div>
                  ) : categories.length === 0 ? (
                    <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                      Pas de dépenses pour cette période
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {categories.map((cat, index) => (
                        <div key={cat.category}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-foreground font-medium">
                              {CATEGORY_LABELS[cat.category] || cat.category}
                            </span>
                            <span className="text-foreground">{formatAmount(cat.total)}</span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${cat.percentage}%`,
                                backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Tableau des tendances */}
              {trends.length > 0 && selectedPeriod === 'this_month' && (
                <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
                  <h2 className="text-lg font-semibold text-foreground mb-4">
                    Tendances vs mois dernier
                  </h2>

                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left text-sm font-medium text-muted-foreground pb-2">Catégorie</th>
                          <th className="text-right text-sm font-medium text-muted-foreground pb-2">Ce mois</th>
                          <th className="text-right text-sm font-medium text-muted-foreground pb-2">Mois dernier</th>
                          <th className="text-right text-sm font-medium text-muted-foreground pb-2">Évolution</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trends.map((trend) => (
                          <tr key={trend.category} className="border-b border-border hover:bg-accent">
                            <td className="py-3 text-sm text-foreground">
                              {CATEGORY_LABELS[trend.category] || trend.category}
                            </td>
                            <td className="py-3 text-right text-sm font-medium text-foreground">
                              {formatAmount(trend.thisMonth)}
                            </td>
                            <td className="py-3 text-right text-sm text-muted-foreground">
                              {formatAmount(trend.lastMonth)}
                            </td>
                            <td className="py-3 text-right">
                              <span
                                className={`text-sm font-medium px-2 py-1 rounded ${
                                  trend.change > 0
                                    ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                                    : trend.change < 0
                                    ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                                    : 'bg-muted text-muted-foreground'
                                }`}
                              >
                                {trend.change > 0 ? '+' : ''}{trend.change}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Graphique en barres */}
              {barData.length > 0 && (
                <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
                  <h2 className="text-lg font-semibold text-foreground mb-4">
                    Comparaison des montants
                  </h2>

                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={barData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                        <XAxis
                          dataKey="name"
                          tick={{ fontSize: 12, fill: chartColors.text }}
                          angle={-45}
                          textAnchor="end"
                          height={80}
                        />
                        <YAxis
                          tick={{ fontSize: 12, fill: chartColors.text }}
                          tickFormatter={(value) => `${value} ${currencySymbol}`}
                        />
                        <Tooltip
                          formatter={(value: number | undefined) => formatAmount(value || 0)}
                          contentStyle={{
                            backgroundColor: chartColors.tooltipBg,
                            border: `1px solid ${chartColors.tooltipBorder}`,
                            borderRadius: '12px',
                            color: chartColors.tooltipText,
                          }}
                          labelStyle={{ color: chartColors.tooltipText, fontWeight: 600 }}
                          itemStyle={{ color: chartColors.tooltipText }}
                        />
                        <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                          {barData.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </AppLayout>
  );
}
