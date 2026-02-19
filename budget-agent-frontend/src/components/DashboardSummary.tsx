'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useSettings, CURRENCY_SYMBOLS } from '@/context/SettingsContext';

interface CategoryBreakdown {
  category: string;
  total: number;
  percentage: number;
}

interface SummaryData {
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  categoryBreakdown: CategoryBreakdown[];
}

interface SparklinePoint {
  date: string;
  balance: number;
}

interface SparklineData {
  sparkline: SparklinePoint[];
  trend: 'positive' | 'negative';
  trendValue: number;
}

interface MonthComparisonData {
  thisMonth: number;
  lastMonth: number;
  percentChange: number;
}

interface MonthEndForecast {
  projectedBalance: number | null;
  currentBalance: number | null;
  projectedExpenses: number | null;
  expectedIncome: number | null;
  avgDailyExpenses: number | null;
  daysRemaining: number;
  daysElapsed: number;
  confidence: 'none' | 'low' | 'medium' | 'high';
  message: string;
}

interface DashboardSummaryProps {
  userId: string;
  isVisible?: boolean; // Optionnel maintenant, le composant se charge toujours
}

// Labels français pour les catégories
const CATEGORY_LABELS: Record<string, string> = {
  loyer: 'Loyer',
  rent: 'Loyer',
  courses: 'Courses',
  groceries: 'Courses',
  restaurants: 'Restaurants',
  transport: 'Transport',
  factures: 'Factures',
  utilities: 'Factures',
  loisirs: 'Loisirs',
  entertainment: 'Loisirs',
  sante: 'Santé',
  health: 'Santé',
  abonnements: 'Abonnements',
  subscriptions: 'Abonnements',
  soins: 'Soins',
  assurance: 'Assurance',
  insurance: 'Assurance',
};

// Couleurs pour les catégories
const CATEGORY_COLORS = [
  'bg-blue-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-purple-500',
  'bg-pink-500',
];

// Composant Sparkline SVG simple
function MiniSparkline({ data, trend }: { data: SparklinePoint[]; trend: 'positive' | 'negative' }) {
  if (!data || data.length < 2) return null;

  const values = data.map(d => d.balance);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const width = 80;
  const height = 24;
  const padding = 2;

  const points = data.map((d, i) => {
    const x = padding + (i / (data.length - 1)) * (width - padding * 2);
    const y = padding + (1 - (d.balance - min) / range) * (height - padding * 2);
    return `${x},${y}`;
  }).join(' ');

  const strokeColor = trend === 'positive' ? '#10B981' : '#EF4444';
  const fillColor = trend === 'positive' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)';

  // Create area path
  const firstPoint = data[0];
  const lastPoint = data[data.length - 1];
  const firstX = padding;
  const lastX = padding + (width - padding * 2);
  const areaPath = `M ${firstX},${height} L ${points} L ${lastX},${height} Z`;

  return (
    <svg width={width} height={height} className="overflow-visible">
      {/* Area fill */}
      <path d={areaPath} fill={fillColor} />
      {/* Line */}
      <polyline
        points={points}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* End dot */}
      <circle
        cx={lastX}
        cy={padding + (1 - (lastPoint.balance - min) / range) * (height - padding * 2)}
        r="2.5"
        fill={strokeColor}
      />
    </svg>
  );
}

export function DashboardSummary({ userId, isVisible = true }: DashboardSummaryProps) {
  const [data, setData] = useState<SummaryData | null>(null);
  const [sparklineData, setSparklineData] = useState<SparklineData | null>(null);
  const [monthComparison, setMonthComparison] = useState<MonthComparisonData | null>(null);
  const [monthEndForecast, setMonthEndForecast] = useState<MonthEndForecast | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEmpty, setIsEmpty] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const { settings, formatAmount } = useSettings();
  const currency = settings.currency;

  // Détecter le scroll pour ajouter l'ombre
  useEffect(() => {
    const handleScroll = () => {
      // On considère qu'on a scrollé si on dépasse 10px
      setIsScrolled(window.scrollY > 10);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const fetchSummary = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setIsEmpty(false);

    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

      // Fetch all data in parallel with timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 secondes timeout

      const fetchWithTimeout = (url: string) => 
        fetch(url, { signal: controller.signal }).catch(err => {
          if (err.name === 'AbortError') {
            throw new Error('Timeout: Le serveur met trop de temps à répondre');
          }
          throw err;
        });

      const [summaryRes, sparklineRes, comparisonRes, forecastRes] = await Promise.all([
        fetchWithTimeout(`${API_URL}/api/summary?userId=${userId}&period=this_month&currency=${currency}`),
        fetchWithTimeout(`${API_URL}/api/analytics/sparkline?userId=${userId}&days=7`),
        fetchWithTimeout(`${API_URL}/api/analytics/month-comparison?userId=${userId}`),
        fetchWithTimeout(`${API_URL}/api/forecast/month-end?userId=${userId}`),
      ]);

      clearTimeout(timeoutId);

      if (!summaryRes.ok) {
        const errorData = await summaryRes.json().catch(() => ({ error: 'Erreur inconnue' }));
        throw new Error(errorData.error || `Erreur ${summaryRes.status}`);
      }

      const result = await summaryRes.json();

      // Vérifie si les données sont vides (aucune transaction)
      if (result.transactionCount === 0 ||
          (result.totalIncome === 0 && result.totalExpenses === 0)) {
        setIsEmpty(true);
        setData(null);
      } else {
        setData(result);
      }

      // Load sparkline data
      if (sparklineRes.ok) {
        const sparkline = await sparklineRes.json();
        setSparklineData(sparkline);
      }

      // Load month comparison data
      if (comparisonRes.ok) {
        const comparison = await comparisonRes.json();
        setMonthComparison(comparison);
      }

      // Load month-end forecast
      if (forecastRes.ok) {
        const forecast = await forecastRes.json();
        setMonthEndForecast(forecast);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erreur inconnue';
      console.error('[DashboardSummary] Erreur:', errorMessage);
      
      // Si c'est une erreur de connexion, message plus explicite
      if (errorMessage.includes('fetch') || errorMessage.includes('Timeout')) {
        setError('Impossible de se connecter au serveur. Vérifiez que le backend est démarré sur le port 3000.');
      } else {
        setError(errorMessage);
      }
    } finally {
      setIsLoading(false);
    }
  }, [userId, currency]);

  // Charger les données au montage et quand la devise change
  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  // Ne pas afficher si isVisible est explicitement false (pour compatibilité)
  if (!isVisible) return null;

  // Classes dynamiques pour l'ombre au scroll
  const shadowClass = isScrolled
    ? 'shadow-lg'
    : 'shadow-sm';

  // Skeleton loader
  if (isLoading) {
    return (
      <div className={`bg-card border-b border-border px-4 py-3 sticky top-0 z-10 transition-shadow duration-300 ${shadowClass}`}>
        <div className="flex items-center justify-between gap-4 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-muted rounded-xl" />
            <div>
              <div className="h-3 w-20 bg-muted rounded mb-2" />
              <div className="h-6 w-28 bg-muted rounded" />
            </div>
          </div>
          <div className="hidden sm:flex gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 bg-muted rounded-full" />
                <div className="h-4 w-20 bg-muted rounded" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Erreur
  if (error) {
    return (
      <div className="bg-red-50 dark:bg-red-950/30 border-b border-red-200 dark:border-red-800 px-4 py-2 text-sm text-red-600 dark:text-red-400 sticky top-0 z-10">
        ⚠️ Impossible de charger le résumé
      </div>
    );
  }

  // État vide - aucune transaction ce mois-ci
  if (isEmpty || !data) {
    return (
      <div className={`bg-card border-b border-border px-4 py-3 sticky top-0 z-10 transition-shadow duration-300 ${shadowClass}`}>
        <div className="flex items-center justify-between gap-4">
          {/* Message vide */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg bg-muted">
              📊
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Aucune transaction ce mois-ci</p>
              <p className="text-xs text-muted-foreground/70">Importez vos transactions pour voir votre résumé</p>
            </div>
          </div>

          {/* CTA Importer */}
          <Link
            href="/settings?tab=import"
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white text-sm font-medium rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            <span className="hidden sm:inline">Importer mes transactions</span>
            <span className="sm:hidden">Importer</span>
          </Link>
        </div>
      </div>
    );
  }

  const netBalance = data.netBalance;
  const isPositive = netBalance >= 0;
  const top3Categories = data.categoryBreakdown.slice(0, 3);

  // Format percent change
  const percentChange = monthComparison?.percentChange ?? 0;
  const isPercentPositive = percentChange >= 0;

  return (
    <div 
      className={`border-b border-border px-4 py-3 transition-all duration-300 ${shadowClass} ${isScrolled ? 'shadow-md' : ''} w-full`}
      style={{
        backgroundColor: 'hsl(var(--card))', // Même opacité que le Header (100%)
        opacity: 1, // Opacité complète pour harmonisation avec Header
        backdropFilter: 'none', // Pas de blur pour correspondre au Header
        WebkitBackdropFilter: 'none', // Pas de blur pour correspondre au Header
        width: '100%',
        maxWidth: '100%',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div className="flex items-center justify-between gap-4">
        {/* Solde net + Sparkline */}
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${
            isPositive ? 'bg-green-100 dark:bg-green-900/30' : 'bg-red-100 dark:bg-red-900/30'
          }`}>
            📊
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs text-muted-foreground font-medium">Solde du mois</p>
              {/* Badge devise */}
              <span className="px-1.5 py-0.5 bg-secondary text-muted-foreground text-[10px] font-medium rounded">
                {currency}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <p className={`text-lg font-bold ${
                isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
              }`}>
                {isPositive ? '+' : ''}{formatAmount(netBalance, false)}
              </p>
              {/* Pourcentage vs mois dernier */}
              {monthComparison && (
                <div className="flex items-center gap-1">
                  <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                    isPercentPositive
                      ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                      : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                  }`}>
                    {isPercentPositive ? '↑' : '↓'} {Math.abs(percentChange)}%
                  </span>
                  <span className="text-[10px] text-muted-foreground hidden sm:inline">vs mois dernier</span>
                </div>
              )}
            </div>

            {/* Projection fin de mois */}
            {monthEndForecast && monthEndForecast.confidence !== 'none' && monthEndForecast.projectedBalance !== null && (
              <div className="flex items-center gap-1.5 mt-1">
                <span className={`text-xs flex items-center gap-1 ${
                  monthEndForecast.projectedBalance >= 0
                    ? 'text-green-600 dark:text-green-400'
                    : 'text-red-600 dark:text-red-400'
                }`}>
                  {monthEndForecast.projectedBalance >= 0 ? '📈' : '📉'}
                  Projection fin de mois : ~{formatAmount(monthEndForecast.projectedBalance, false)}
                </span>

                {/* Tooltip info */}
                <div className="relative">
                  <button
                    onMouseEnter={() => setShowTooltip(true)}
                    onMouseLeave={() => setShowTooltip(false)}
                    className="text-muted-foreground hover:text-foreground cursor-help"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </button>

                  {showTooltip && (
                    <div className="absolute left-0 bottom-full mb-2 w-64 p-3 bg-popover border border-border text-popover-foreground text-xs rounded-lg shadow-lg z-50">
                      <p className="font-medium mb-1">{monthEndForecast.message}</p>
                      <ul className="space-y-1 text-muted-foreground">
                        <li>• Dépenses moy./jour : {formatAmount(monthEndForecast.avgDailyExpenses || 0, false)}</li>
                        <li>• Jours restants : {monthEndForecast.daysRemaining}</li>
                        <li>• Dépenses projetées : {formatAmount(monthEndForecast.projectedExpenses || 0, false)}</li>
                        {monthEndForecast.expectedIncome && monthEndForecast.expectedIncome > 0 && (
                          <li>• Revenus attendus : +{formatAmount(monthEndForecast.expectedIncome, false)}</li>
                        )}
                      </ul>
                      <div className="absolute left-3 bottom-[-6px] w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[6px] border-t-popover" />
                    </div>
                  )}
                </div>

                {/* Badge de confiance */}
                {monthEndForecast.confidence === 'low' && (
                  <span className="text-[10px] px-1.5 py-0.5 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded">
                    ~approx.
                  </span>
                )}
              </div>
            )}
          </div>
          {/* Mini Sparkline - 7 jours */}
          {sparklineData && sparklineData.sparkline.length > 1 && (
            <div className="hidden md:flex flex-col items-center ml-2">
              <MiniSparkline data={sparklineData.sparkline} trend={sparklineData.trend} />
              <span className="text-[10px] text-muted-foreground mt-0.5">7 jours</span>
            </div>
          )}
        </div>

        {/* Top 3 catégories - Desktop */}
        <div className="hidden sm:flex items-center gap-4">
          <span className="text-xs text-muted-foreground uppercase tracking-wide">Top dépenses</span>
          {top3Categories.length > 0 ? (
            top3Categories.map((cat, index) => (
              <div key={cat.category} className="flex items-center gap-2">
                <div className={`w-2.5 h-2.5 rounded-full ${CATEGORY_COLORS[index]}`} />
                <span className="text-sm text-foreground">
                  {CATEGORY_LABELS[cat.category.toLowerCase()] || cat.category}
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {formatAmount(cat.total, false)}
                </span>
              </div>
            ))
          ) : (
            <span className="text-sm text-muted-foreground">Aucune dépense</span>
          )}
        </div>

        {/* Top 3 catégories - Mobile (compact) */}
        <div className="flex sm:hidden items-center gap-2 overflow-x-auto">
          {top3Categories.length > 0 ? (
            top3Categories.map((cat, index) => (
              <div
                key={cat.category}
                className="flex items-center gap-1 px-2 py-1 bg-secondary rounded-full text-xs whitespace-nowrap"
              >
                <div className={`w-2 h-2 rounded-full ${CATEGORY_COLORS[index]}`} />
                <span className="font-medium">{formatAmount(cat.total, false)}</span>
              </div>
            ))
          ) : (
            <span className="text-xs text-muted-foreground px-2 py-1">Aucune dépense</span>
          )}
        </div>
      </div>

      {/* Barre de progression des dépenses */}
      {top3Categories.length > 0 && (
        <div className="mt-2 hidden sm:block">
          <div className="flex h-1.5 rounded-full overflow-hidden bg-muted">
            {top3Categories.map((cat, index) => (
              <div
                key={cat.category}
                className={`${CATEGORY_COLORS[index]} transition-all duration-500`}
                style={{ width: `${cat.percentage}%` }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
