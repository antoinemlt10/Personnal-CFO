'use client';

import { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Area,
  AreaChart,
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

// Formatte le mois pour l'affichage
function formatMonth(monthStr: string): string {
  const [year, month] = monthStr.split('-');
  const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
  return `${months[parseInt(month) - 1]} ${year}`;
}

interface BalanceData {
  month: string;
  income: number;
  expenses: number;
  net: number;
}

interface CategoryData {
  category: string;
  total: number;
  percentage: number;
}

interface Stats {
  avgBalance: number;
  bestMonth: { month: string; net: number } | null;
  worstMonth: { month: string; net: number } | null;
}

interface Insight {
  icon: string;
  message: string;
  type: 'positive' | 'negative' | 'neutral';
}

const PERIOD_OPTIONS = [
  { value: 3, label: '3 derniers mois' },
  { value: 6, label: '6 derniers mois' },
  { value: 12, label: '12 derniers mois' },
];

export default function AnalyticsPage() {
  const [balanceHistory, setBalanceHistory] = useState<BalanceData[]>([]);
  const [categories, setCategories] = useState<CategoryData[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [isLoadingBalance, setIsLoadingBalance] = useState(true);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [isLoadingInsights, setIsLoadingInsights] = useState(true);
  const [errorBalance, setErrorBalance] = useState<string | null>(null);
  const [errorCategories, setErrorCategories] = useState<string | null>(null);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState(6);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const { user } = useAuth();
  const { settings, formatAmount } = useSettings();
  const userId = user?.id || DEMO_USER_ID;
  const currencySymbol = settings.currency === 'EUR' ? '€' : settings.currency === 'USD' ? '$' : settings.currency === 'GBP' ? '£' : settings.currency;

  // Couleurs pour les graphiques selon le thème
  const chartColors = {
    grid: isDark ? 'rgb(71 85 105)' : 'rgb(226 232 240)', // slate-600 en dark, slate-200 en light
    text: isDark ? 'rgb(203 213 225)' : 'rgb(71 85 105)', // slate-300 en dark, slate-600 en light
    tooltipBg: isDark ? 'rgb(15 23 42)' : 'rgb(255 255 255)', // slate-950 en dark, white en light
    tooltipBorder: isDark ? 'rgb(51 65 85)' : 'rgb(226 232 240)', // slate-700 en dark, slate-200 en light
    tooltipText: isDark ? 'rgb(241 245 249)' : 'rgb(15 23 42)', // slate-100 en dark, slate-950 en light
  };

  // Charge l'historique du solde
  useEffect(() => {
    async function loadBalanceHistory() {
      try {
        setIsLoadingBalance(true);
        setErrorBalance(null);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        const res = await fetch(
          `${API_URL}/api/analytics/balance-history?userId=${userId}&months=${selectedPeriod}`,
          { signal: controller.signal }
        );

        clearTimeout(timeoutId);

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ error: 'Erreur de chargement' }));
          throw new Error(errorData.error || `Erreur ${res.status}`);
        }

        const data = await res.json();

        if (data.error) {
          throw new Error(data.error);
        }

        setBalanceHistory(data.balanceHistory || []);
        setStats(data.stats || null);
      } catch (error) {
        console.error('Erreur chargement balance history:', error);
        const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
        
        if (errorMessage.includes('aborted') || errorMessage.includes('Timeout')) {
          setErrorBalance('Timeout: Le serveur met trop de temps à répondre');
        } else if (errorMessage.includes('fetch')) {
          setErrorBalance('Impossible de se connecter au serveur');
        } else {
          setErrorBalance(`Impossible de charger les données: ${errorMessage}`);
        }
      } finally {
        setIsLoadingBalance(false);
      }
    }

    loadBalanceHistory();
  }, [userId, selectedPeriod]);

  // Charge les insights
  useEffect(() => {
    async function loadInsights() {
      try {
        setIsLoadingInsights(true);
        const res = await fetch(`${API_URL}/api/analytics/insights?userId=${userId}`);
        const data = await res.json();

        if (data.insights) {
          setInsights(data.insights);
        }
      } catch (error) {
        console.error('Erreur chargement insights:', error);
      } finally {
        setIsLoadingInsights(false);
      }
    }

    loadInsights();
  }, [userId]);

  // Charge les catégories de dépenses
  useEffect(() => {
    async function loadCategories() {
      try {
        setIsLoadingCategories(true);
        setErrorCategories(null);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        const res = await fetch(
          `${API_URL}/api/analytics/categories?userId=${userId}&period=this_month`,
          { signal: controller.signal }
        );

        clearTimeout(timeoutId);

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ error: 'Erreur de chargement' }));
          throw new Error(errorData.error || `Erreur ${res.status}`);
        }

        const data = await res.json();

        if (data.error) {
          throw new Error(data.error);
        }

        setCategories(data.categories || []);
        setTotalExpenses(data.totalExpenses || 0);
      } catch (error) {
        console.error('Erreur chargement categories:', error);
        const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
        
        if (errorMessage.includes('aborted') || errorMessage.includes('Timeout')) {
          setErrorCategories('Timeout: Le serveur met trop de temps à répondre');
        } else if (errorMessage.includes('fetch')) {
          setErrorCategories('Impossible de se connecter au serveur');
        } else {
          setErrorCategories(`Impossible de charger les données: ${errorMessage}`);
        }
      } finally {
        setIsLoadingCategories(false);
      }
    }

    loadCategories();
  }, [userId]);

  // Prépare les données pour les graphiques
  const chartData = balanceHistory.map((item) => ({
    ...item,
    monthLabel: formatMonth(item.month),
  }));

  const pieData = categories.map((cat) => ({
    name: CATEGORY_LABELS[cat.category] || cat.category,
    value: cat.total,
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
                <span>📊</span> Analytics
              </h1>
              <p className="text-sm text-muted-foreground">Vue d'ensemble de tes finances</p>
            </div>

            {/* Sélecteur de période */}
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(Number(e.target.value))}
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
          {/* Cartes récapitulatives */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Solde moyen */}
            <div className="bg-card rounded-2xl p-5 shadow-sm border border-border">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                  <span className="text-lg">📈</span>
                </div>
                <span className="text-sm text-muted-foreground">Solde moyen ({selectedPeriod} mois)</span>
              </div>
              {isLoadingBalance ? (
                <div className="h-8 bg-muted rounded animate-pulse" />
              ) : stats ? (
                <p className={`text-2xl font-bold ${stats.avgBalance >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-red-600 dark:text-red-400'}`}>
                  {stats.avgBalance >= 0 ? '+' : ''}{formatAmount(stats.avgBalance)}
                </p>
              ) : (
                <p className="text-2xl font-bold text-muted-foreground">--</p>
              )}
            </div>

            {/* Meilleur mois */}
            <div className="bg-card rounded-2xl p-5 shadow-sm border border-border">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
                  <span className="text-lg">🏆</span>
                </div>
                <span className="text-sm text-muted-foreground">Meilleur mois</span>
              </div>
              {isLoadingBalance ? (
                <div className="h-8 bg-muted rounded animate-pulse" />
              ) : stats?.bestMonth ? (
                <div>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                    +{formatAmount(stats.bestMonth.net)}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatMonth(stats.bestMonth.month)}</p>
                </div>
              ) : (
                <p className="text-2xl font-bold text-muted-foreground">--</p>
              )}
            </div>

            {/* Pire mois */}
            <div className="bg-card rounded-2xl p-5 shadow-sm border border-border">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-xl flex items-center justify-center">
                  <span className="text-lg">📉</span>
                </div>
                <span className="text-sm text-muted-foreground">Mois le plus difficile</span>
              </div>
              {isLoadingBalance ? (
                <div className="h-8 bg-muted rounded animate-pulse" />
              ) : stats?.worstMonth ? (
                <div>
                  <p className={`text-2xl font-bold ${stats.worstMonth.net >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                    {stats.worstMonth.net >= 0 ? '+' : ''}{formatAmount(stats.worstMonth.net)}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatMonth(stats.worstMonth.month)}</p>
                </div>
              ) : (
                <p className="text-2xl font-bold text-muted-foreground">--</p>
              )}
            </div>
          </section>

          {/* Section Tendances et Insights */}
          {insights.length > 0 && (
            <section className="bg-card rounded-2xl p-6 border border-border">
              <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                <span>💡</span> Tendances et insights
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {isLoadingInsights ? (
                  [1, 2, 3].map((i) => (
                    <div key={i} className="bg-secondary rounded-xl p-4 animate-pulse">
                      <div className="h-4 bg-muted rounded w-3/4" />
                    </div>
                  ))
                ) : (
                  insights.map((insight, index) => (
                    <div
                      key={index}
                      className={`bg-secondary rounded-xl p-4 border ${
                        insight.type === 'positive'
                          ? 'border-green-200 dark:border-green-800'
                          : insight.type === 'negative'
                          ? 'border-red-200 dark:border-red-800'
                          : 'border-border'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="text-xl flex-shrink-0">{insight.icon}</span>
                        <p
                          className={`text-sm ${
                            insight.type === 'positive'
                              ? 'text-green-700 dark:text-green-300'
                              : insight.type === 'negative'
                              ? 'text-red-700 dark:text-red-300'
                              : 'text-foreground'
                          }`}
                        >
                          {insight.message}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {/* Graphique : Évolution du solde net */}
          <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Évolution du solde net ({selectedPeriod} mois)
            </h2>

            {isLoadingBalance ? (
              <div className="h-[300px] flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400" />
              </div>
            ) : errorBalance ? (
              <div className="h-[300px] flex items-center justify-center text-red-600 dark:text-red-400">
                {errorBalance}
              </div>
            ) : chartData.length === 0 ? (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                Pas de données disponibles
              </div>
            ) : (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorNet" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      dataKey="monthLabel"
                      tick={{ fontSize: 12, fill: chartColors.text }}
                      axisLine={{ stroke: chartColors.grid }}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: chartColors.text }}
                      axisLine={{ stroke: chartColors.grid }}
                      tickFormatter={(value) => `${value} ${currencySymbol}`}
                    />
                    <Tooltip
                      formatter={(value) => [formatAmount(Number(value) || 0), 'Solde net']}
                      labelStyle={{ color: chartColors.tooltipText, fontWeight: 600 }}
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        borderRadius: '12px',
                        boxShadow: isDark ? '0 4px 6px -1px rgba(0, 0, 0, 0.3)' : '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                        color: chartColors.tooltipText,
                      }}
                      itemStyle={{ color: chartColors.tooltipText }}
                    />
                    <Area
                      type="monotone"
                      dataKey="net"
                      stroke="#3B82F6"
                      strokeWidth={3}
                      fill="url(#colorNet)"
                      dot={{ fill: '#3B82F6', strokeWidth: 2, r: 4 }}
                      activeDot={{ r: 6, fill: '#2563EB' }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Légende revenus/dépenses */}
            {!isLoadingBalance && chartData.length > 0 && (
              <div className="flex justify-center gap-6 mt-4 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-green-500" />
                  <span className="text-foreground">Revenus</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <span className="text-foreground">Dépenses</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-blue-500" />
                  <span className="text-foreground">Solde net</span>
                </div>
              </div>
            )}
          </section>

          {/* Graphiques : Dépenses par catégorie */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Camembert */}
            <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
              <h2 className="text-lg font-semibold text-foreground mb-1">
                Dépenses par catégorie
              </h2>
              <p className="text-sm text-muted-foreground mb-4">Mois en cours</p>

              {isLoadingCategories ? (
                <div className="h-[280px] flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400" />
                </div>
              ) : errorCategories ? (
                <div className="h-[280px] flex items-center justify-center text-red-600 dark:text-red-400">
                  {errorCategories}
                </div>
              ) : pieData.length === 0 ? (
                <div className="h-[280px] flex items-center justify-center text-muted-foreground">
                  Pas de dépenses ce mois
                </div>
              ) : (
                <>
                  <div className="h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={90}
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
                          formatter={(value) => formatAmount(Number(value) || 0)}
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

                  {/* Légende custom */}
                  <div className="flex flex-wrap gap-3 justify-center mt-2">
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
              <h2 className="text-lg font-semibold text-foreground mb-1">
                Top catégories
              </h2>
              <p className="text-sm text-muted-foreground mb-4">
                Total : {formatAmount(totalExpenses)}
              </p>

              {isLoadingCategories ? (
                <div className="h-[280px] flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400" />
                </div>
              ) : errorCategories ? (
                <div className="h-[280px] flex items-center justify-center text-red-600 dark:text-red-400">
                  {errorCategories}
                </div>
              ) : categories.length === 0 ? (
                <div className="h-[280px] flex items-center justify-center text-muted-foreground">
                  Pas de dépenses ce mois
                </div>
              ) : (
                <div className="space-y-3">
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

          {/* Graphique revenus vs dépenses */}
          <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
            <h2 className="text-lg font-semibold text-foreground mb-4">
              Revenus vs Dépenses
            </h2>

            {isLoadingBalance ? (
              <div className="h-[250px] flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400" />
              </div>
            ) : chartData.length === 0 ? (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground">
                Pas de données disponibles
              </div>
            ) : (
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      dataKey="monthLabel"
                      tick={{ fontSize: 12, fill: chartColors.text }}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: chartColors.text }}
                      tickFormatter={(value) => `${value} ${currencySymbol}`}
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        formatAmount(Number(value) || 0),
                        name === 'income' ? 'Revenus' : 'Dépenses',
                      ]}
                      contentStyle={{
                        backgroundColor: chartColors.tooltipBg,
                        border: `1px solid ${chartColors.tooltipBorder}`,
                        borderRadius: '12px',
                        color: chartColors.tooltipText,
                      }}
                      labelStyle={{ color: chartColors.tooltipText, fontWeight: 600 }}
                      itemStyle={{ color: chartColors.tooltipText }}
                    />
                    <Bar dataKey="income" name="income" fill="#10B981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expenses" name="expenses" fill="#EF4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </main>
      </div>
    </AppLayout>
  );
}
