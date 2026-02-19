'use client';

import { useState, useEffect, useRef } from 'react';
import { AppLayout } from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/hooks/useTranslation';
import { Toast, useToast } from '@/components/Toast';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

// ============ INTERFACES ============
interface Asset {
  id: string;
  assetType: string;
  name: string;
  amount: number;
  currency: string;
  acquisitionDate: string | null;
  notes: string | null;
}

interface OverviewData {
  totalWealth: number;
  monthlySavings: number;
  savingsRate: number;
  savingsChange: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  diversificationScore: number;
}

interface Rule503020Data {
  income: number;
  essentials: { amount: number; percentage: number; recommended: number };
  leisure: { amount: number; percentage: number; recommended: number };
  savings: { amount: number; percentage: number; recommended: number };
  compliance: { essentials: boolean; leisure: boolean; savings: boolean };
  isHealthy: boolean;
}

interface DiversificationData {
  score: number;
  breakdown: { type: string; amount: number; percentage: number }[];
  recommendations: string[];
}

interface Opportunity {
  id: string;
  title: string;
  message: string;
  impact: string;
  potentialSavings: number | null;
  effortLevel: string | null;
}

// ============ FAKE DATA FALLBACK (affichées si l'API échoue) ============
const FALLBACK_OVERVIEW: OverviewData = {
  totalWealth: 15000,
  monthlySavings: 500,
  savingsRate: 15.6,
  savingsChange: 11.1,
  monthlyIncome: 3200,
  monthlyExpenses: 2700,
  diversificationScore: 7.2,
};

const FALLBACK_RULE503020: Rule503020Data = {
  income: 3200,
  essentials: { amount: 1760, percentage: 55, recommended: 50 },
  leisure: { amount: 800, percentage: 25, recommended: 30 },
  savings: { amount: 640, percentage: 20, recommended: 20 },
  compliance: { essentials: false, leisure: true, savings: true },
  isHealthy: true,
};

const FALLBACK_DIVERSIFICATION: DiversificationData = {
  score: 7.2,
  breakdown: [
    { type: 'savings', amount: 8000, percentage: 53 },
    { type: 'stocks', amount: 5000, percentage: 33 },
    { type: 'crypto', amount: 2000, percentage: 13 },
  ],
  recommendations: [
    'Tu as 53% en Épargne liquide. Envisage de diversifier.',
    'Attention au risque élevé des crypto-monnaies (13%).',
  ],
};

const FALLBACK_ASSETS: Asset[] = [
  { id: 'fake-1', assetType: 'savings', name: 'Livret A', amount: 5000, currency: 'EUR', acquisitionDate: null, notes: null },
  { id: 'fake-2', assetType: 'savings', name: 'Compte épargne', amount: 3000, currency: 'EUR', acquisitionDate: null, notes: null },
  { id: 'fake-3', assetType: 'stocks', name: 'ETF World', amount: 5000, currency: 'EUR', acquisitionDate: '2023-06-15', notes: null },
  { id: 'fake-4', assetType: 'crypto', name: 'Bitcoin', amount: 2000, currency: 'EUR', acquisitionDate: '2023-01-10', notes: null },
];

const FALLBACK_OPPORTUNITIES: Opportunity[] = [
  { id: 'opp-1', title: 'Abonnements inutilisés', message: 'Annule 3 abonnements pour économiser 45€/mois', impact: 'high', potentialSavings: 45, effortLevel: 'easy' },
  { id: 'opp-2', title: 'Optimise tes restos', message: 'Réduis de 20% pour économiser 30€/mois', impact: 'medium', potentialSavings: 30, effortLevel: 'medium' },
];

// ============ CONSTANTS ============
const ASSET_TYPES = [
  { value: 'savings', icon: '🏦' },
  { value: 'stocks', icon: '📈' },
  { value: 'real_estate', icon: '🏠' },
  { value: 'crypto', icon: '₿' },
  { value: 'other', icon: '💼' },
];

const ASSET_ICONS: Record<string, string> = {
  savings: '🏦',
  stocks: '📈',
  real_estate: '🏠',
  crypto: '₿',
  other: '💼',
};

// ============ COMPONENT ============
export default function SavingsPage() {
  const { user } = useAuth();
  const { formatAmount, settings } = useSettings();
  const { t } = useTranslation();
  const { toast, showToast, hideToast } = useToast();

  // Use ref to get stable userId and prevent re-fetching
  const userIdRef = useRef(user?.id || DEMO_USER_ID);
  const hasFetchedRef = useRef(false);

  // Data states - initialize with fallback data to show immediately
  const [overview, setOverview] = useState<OverviewData>(FALLBACK_OVERVIEW);
  const [rule503020, setRule503020] = useState<Rule503020Data>(FALLBACK_RULE503020);
  const [diversification, setDiversification] = useState<DiversificationData>(FALLBACK_DIVERSIFICATION);
  const [assets, setAssets] = useState<Asset[]>(FALLBACK_ASSETS);
  const [opportunities, setOpportunities] = useState<Opportunity[]>(FALLBACK_OPPORTUNITIES);

  // Loading state - start as false since we have fallback data
  const [isLoading, setIsLoading] = useState(false);
  const [dataSource, setDataSource] = useState<'fallback' | 'api'>('fallback');

  // Modal states
  const [showAddAssetModal, setShowAddAssetModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);

  // Form states
  const [formAssetType, setFormAssetType] = useState('savings');
  const [formName, setFormName] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formAcquisitionDate, setFormAcquisitionDate] = useState('');
  const [formNotes, setFormNotes] = useState('');

  // Calculator states
  const [calcGoalAmount, setCalcGoalAmount] = useState('10000');
  const [calcGoalMonths, setCalcGoalMonths] = useState('24');
  const [calcInitialCapital, setCalcInitialCapital] = useState('1000');
  const [calcMonthlyContribution, setCalcMonthlyContribution] = useState('200');
  const [calcAnnualRate, setCalcAnnualRate] = useState('5');
  const [calcYears, setCalcYears] = useState('10');
  const [activeCalculator, setActiveCalculator] = useState<'goal' | 'compound'>('goal');

  // ============ DATA FETCHING ============
  useEffect(() => {
    // Prevent multiple fetches
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;

    const userId = userIdRef.current;
    console.log('[Savings] Starting data fetch for userId:', userId);

    const fetchData = async () => {
      setIsLoading(true);

      try {
        // Fetch all endpoints with a 8 second timeout each
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);

        const fetchWithFallback = async (url: string): Promise<unknown> => {
          try {
            const res = await fetch(url, { signal: controller.signal });
            if (res.ok) {
              return await res.json();
            }
            console.warn(`[Savings] ${url} returned ${res.status}`);
            return null;
          } catch (e) {
            console.warn(`[Savings] Failed to fetch ${url}:`, e);
            return null;
          }
        };

        // Fetch all data in parallel
        const [overviewData, ruleData, divData, assetsData, oppData] = await Promise.all([
          fetchWithFallback(`${API_URL}/api/savings/overview?userId=${userId}`),
          fetchWithFallback(`${API_URL}/api/savings/rule-50-30-20?userId=${userId}`),
          fetchWithFallback(`${API_URL}/api/savings/diversification-score?userId=${userId}`),
          fetchWithFallback(`${API_URL}/api/savings/assets?userId=${userId}`),
          fetchWithFallback(`${API_URL}/api/savings/opportunities?userId=${userId}`),
        ]);

        clearTimeout(timeoutId);
        let gotRealData = false;

        // Process overview
        if (overviewData) {
          console.log('[Savings] Got overview data:', overviewData);
          setOverview(overviewData as OverviewData);
          gotRealData = true;
        }

        // Process rule 50/30/20
        if (ruleData) {
          console.log('[Savings] Got rule data:', ruleData);
          const data = ruleData as any;
          const transformed: Rule503020Data = {
            income: data.totalIncome || 0,
            essentials: {
              amount: data.breakdown?.essentials?.amount || 0,
              percentage: data.breakdown?.essentials?.percent || 0,
              recommended: data.breakdown?.essentials?.recommended || 50,
            },
            leisure: {
              amount: data.breakdown?.leisure?.amount || 0,
              percentage: data.breakdown?.leisure?.percent || 0,
              recommended: data.breakdown?.leisure?.recommended || 30,
            },
            savings: {
              amount: data.breakdown?.savings?.amount || 0,
              percentage: data.breakdown?.savings?.percent || 0,
              recommended: data.breakdown?.savings?.recommended || 20,
            },
            compliance: {
              essentials: data.breakdown?.essentials?.status === 'good',
              leisure: data.breakdown?.leisure?.status === 'good',
              savings: data.breakdown?.savings?.status === 'good',
            },
            isHealthy: data.overallStatus === 'good',
          };
          setRule503020(transformed);
          gotRealData = true;
        }

        // Process diversification
        if (divData) {
          console.log('[Savings] Got diversification data:', divData);
          const data = divData as any;
          const transformed: DiversificationData = {
            score: data.score || 0,
            breakdown: (data.breakdown || []).map((item: { type: string; amount: number; percentage: number }) => ({
              type: item.type,
              amount: item.amount,
              percentage: item.percentage,
            })),
            recommendations: (data.recommendations || []).map((rec: { message: string } | string) =>
              typeof rec === 'string' ? rec : rec.message
            ),
          };
          setDiversification(transformed);
          gotRealData = true;
        }

        // Process assets
        if (assetsData) {
          const data = assetsData as any;
          if (data.assets) {
            console.log('[Savings] Got assets data:', data);
            setAssets(data.assets);
            gotRealData = true;
          }
        }

        // Process opportunities
        if (oppData) {
          console.log('[Savings] Got opportunities data:', oppData);
          const data = oppData as any;
          const allOpportunities: Opportunity[] = [];

          if (data.recommendations) {
            for (const rec of data.recommendations) {
              allOpportunities.push({
                id: rec.id || `rec-${Math.random()}`,
                title: rec.title || 'Recommendation',
                message: rec.message || '',
                impact: rec.impact || 'medium',
                potentialSavings: rec.potentialSavings ? Number(rec.potentialSavings) : null,
                effortLevel: rec.effortLevel || null,
              });
            }
          }

          if (data.opportunities) {
            for (const opp of data.opportunities) {
              allOpportunities.push({
                id: `opp-${Math.random()}`,
                title: opp.title || 'Opportunity',
                message: opp.message || '',
                impact: opp.type || 'medium',
                potentialSavings: opp.potentialSavings || null,
                effortLevel: opp.effortLevel || null,
              });
            }
          }

          if (allOpportunities.length > 0) {
            setOpportunities(allOpportunities);
            gotRealData = true;
          }
        }

        if (gotRealData) {
          setDataSource('api');
        }

        console.log('[Savings] Data fetch complete, source:', gotRealData ? 'api' : 'fallback');
      } catch (error) {
        console.error('[Savings] Fetch error:', error);
        // Keep fallback data, no need to set anything
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []); // Empty deps - only run once on mount

  // ============ HANDLERS ============
  const handleAddAsset = async () => {
    if (!formName.trim()) {
      showToast(t.savings.assetName + ' required', 'error');
      return;
    }
    if (!formAmount || isNaN(Number(formAmount)) || Number(formAmount) <= 0) {
      showToast(t.savings.amount + ' must be positive', 'error');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/savings/assets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userIdRef.current,
          assetType: formAssetType,
          name: formName,
          amount: Number(formAmount),
          currency: settings.currency,
          acquisitionDate: formAcquisitionDate || null,
          notes: formNotes || null,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setAssets(prev => [...prev, { ...data.asset, amount: Number(data.asset.amount) }]);
        showToast(t.common.success, 'success');
        setShowAddAssetModal(false);
        resetForm();
      } else {
        const data = await response.json();
        showToast(data.error || t.errors.saveFailed, 'error');
      }
    } catch {
      showToast(t.errors.saveFailed, 'error');
    }
  };

  const handleEditAsset = async () => {
    if (!editingAsset) return;

    try {
      const response = await fetch(`${API_URL}/api/savings/assets/${editingAsset.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: formAssetType,
          name: formName,
          amount: Number(formAmount),
          acquisitionDate: formAcquisitionDate || null,
          notes: formNotes || null,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setAssets(prev => prev.map(a => a.id === editingAsset.id ? { ...data.asset, amount: Number(data.asset.amount) } : a));
        showToast(t.common.success, 'success');
        setEditingAsset(null);
        resetForm();
      } else {
        const data = await response.json();
        showToast(data.error || t.errors.saveFailed, 'error');
      }
    } catch {
      showToast(t.errors.saveFailed, 'error');
    }
  };

  const handleDeleteAsset = async (asset: Asset) => {
    if (!confirm(`${t.savings.deleteAsset}: "${asset.name}" ?`)) return;

    try {
      const response = await fetch(`${API_URL}/api/savings/assets/${asset.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setAssets(prev => prev.filter(a => a.id !== asset.id));
        showToast(t.common.success, 'success');
      } else {
        showToast(t.errors.saveFailed, 'error');
      }
    } catch {
      showToast(t.errors.saveFailed, 'error');
    }
  };

  const openEditModal = (asset: Asset) => {
    setEditingAsset(asset);
    setFormAssetType(asset.assetType);
    setFormName(asset.name);
    setFormAmount(String(asset.amount));
    setFormAcquisitionDate(asset.acquisitionDate ? asset.acquisitionDate.split('T')[0] : '');
    setFormNotes(asset.notes || '');
  };

  const resetForm = () => {
    setFormAssetType('savings');
    setFormName('');
    setFormAmount('');
    setFormAcquisitionDate('');
    setFormNotes('');
  };

  // ============ CALCULATORS ============
  const calculateMonthlySavingsNeeded = (): number => {
    const goal = Number(calcGoalAmount) || 0;
    const months = Number(calcGoalMonths) || 1;
    return goal / months;
  };

  const calculateCompoundInterest = (): { finalAmount: number; totalInterest: number } => {
    const P = Number(calcInitialCapital) || 0;
    const PMT = Number(calcMonthlyContribution) || 0;
    const r = (Number(calcAnnualRate) || 0) / 100 / 12;
    const n = (Number(calcYears) || 0) * 12;

    if (r === 0) {
      const finalAmount = P + PMT * n;
      return { finalAmount, totalInterest: 0 };
    }

    const futureValueInitial = P * Math.pow(1 + r, n);
    const futureValueContributions = PMT * ((Math.pow(1 + r, n) - 1) / r);
    const finalAmount = futureValueInitial + futureValueContributions;
    const totalContributed = P + PMT * n;
    const totalInterest = finalAmount - totalContributed;

    return { finalAmount, totalInterest };
  };

  // ============ HELPERS ============
  const getAssetTypeLabel = (type: string): string => {
    switch (type) {
      case 'savings': return t.savings.liquidSavings;
      case 'stocks': return t.savings.stocksEtf;
      case 'real_estate': return t.savings.realEstate;
      case 'crypto': return t.savings.crypto;
      case 'other': return t.savings.otherAssets;
      default: return type;
    }
  };

  const getEffortLabel = (level: string | null): string => {
    switch (level) {
      case 'easy': return t.savings.easy;
      case 'medium': return t.savings.medium;
      case 'hard': return t.savings.hard;
      default: return '';
    }
  };

  const getEffortColor = (level: string | null): string => {
    switch (level) {
      case 'easy': return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400';
      case 'medium': return 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400';
      case 'hard': return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getDiversificationScoreColor = (score: number): string => {
    if (score >= 7) return 'text-green-600 dark:text-green-400';
    if (score >= 4) return 'text-amber-600 dark:text-amber-400';
    return 'text-red-600 dark:text-red-400';
  };

  // ============ RENDER ============
  return (
    <AppLayout>
      <div className="min-h-screen bg-background p-4 sm:p-6">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">{t.savings.title}</h1>
            <p className="text-sm text-muted-foreground">{t.savings.subtitle}</p>
            {/* Data source indicator */}
            {dataSource === 'fallback' && (
              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                📊 Données de démonstration
              </p>
            )}
          </div>

          {/* Disclaimer */}
          <div className="mb-6 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg">
            <p className="text-xs text-amber-700 dark:text-amber-300">{t.savings.disclaimer}</p>
          </div>

          {/* Loading indicator (subtle, doesn't block content) */}
          {isLoading && (
            <div className="mb-4 p-2 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center gap-2">
              <div className="animate-spin h-4 w-4 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full" />
              <span className="text-sm text-blue-700 dark:text-blue-300">Chargement des données...</span>
            </div>
          )}

          {/* Overview Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-card rounded-xl p-4 border border-border shadow-sm">
              <p className="text-xs text-muted-foreground mb-1">{t.savings.totalWealth}</p>
              <p className="text-xl font-bold text-foreground">
                {formatAmount(overview.totalWealth, false)}
              </p>
            </div>
            <div className="bg-card rounded-xl p-4 border border-border shadow-sm">
              <p className="text-xs text-muted-foreground mb-1">{t.savings.monthlySavings}</p>
              <p className="text-xl font-bold text-green-600 dark:text-green-400">
                {formatAmount(overview.monthlySavings, false)}
              </p>
            </div>
            <div className="bg-card rounded-xl p-4 border border-border shadow-sm">
              <p className="text-xs text-muted-foreground mb-1">{t.savings.savingsRate}</p>
              <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                {overview.savingsRate.toFixed(1)}%
              </p>
              {overview.savingsChange != null && overview.savingsChange !== 0 && (
                <p className={`text-xs ${overview.savingsChange > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                  {overview.savingsChange > 0 ? '+' : ''}{overview.savingsChange.toFixed(1)}% {t.savings.vsLastMonth}
                </p>
              )}
            </div>
            <div className="bg-card rounded-xl p-4 border border-border shadow-sm">
              <p className="text-xs text-muted-foreground mb-1">{t.savings.diversificationScore}</p>
              <p className={`text-xl font-bold ${getDiversificationScoreColor(diversification.score)}`}>
                {diversification.score.toFixed(1)}/10
              </p>
            </div>
          </div>

          {/* 50/30/20 Rule Section */}
          <div className="bg-card rounded-xl p-5 border border-border shadow-sm mb-6">
            <h2 className="text-lg font-semibold text-foreground mb-1">{t.savings.rule503020}</h2>
            <p className="text-sm text-muted-foreground mb-4">{t.savings.rule503020Description}</p>

            <div className="space-y-4">
              {/* Essentials - 50% */}
              <div>
                <div className="flex justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🏠</span>
                    <span className="text-sm font-medium text-foreground">{t.savings.essentials}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-medium text-foreground">{rule503020.essentials.percentage.toFixed(0)}%</span>
                    <span className="text-xs text-muted-foreground ml-1">/ 50% {t.savings.recommended}</span>
                  </div>
                </div>
                <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${rule503020.compliance.essentials ? 'bg-green-500 dark:bg-green-400' : 'bg-red-500 dark:bg-red-400'}`}
                    style={{ width: `${Math.min(rule503020.essentials.percentage, 100)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{t.savings.essentialsDescription}</p>
              </div>

              {/* Leisure - 30% */}
              <div>
                <div className="flex justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🎉</span>
                    <span className="text-sm font-medium text-foreground">{t.savings.leisure}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-medium text-foreground">{rule503020.leisure.percentage.toFixed(0)}%</span>
                    <span className="text-xs text-muted-foreground ml-1">/ 30% {t.savings.recommended}</span>
                  </div>
                </div>
                <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${rule503020.compliance.leisure ? 'bg-green-500 dark:bg-green-400' : 'bg-amber-500 dark:bg-amber-400'}`}
                    style={{ width: `${Math.min(rule503020.leisure.percentage, 100)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{t.savings.leisureDescription}</p>
              </div>

              {/* Savings - 20% */}
              <div>
                <div className="flex justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">💰</span>
                    <span className="text-sm font-medium text-foreground">{t.savings.savingsCategory}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-medium text-foreground">{rule503020.savings.percentage.toFixed(0)}%</span>
                    <span className="text-xs text-muted-foreground ml-1">/ 20% {t.savings.recommended}</span>
                  </div>
                </div>
                <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${rule503020.compliance.savings ? 'bg-green-500 dark:bg-green-400' : 'bg-red-500 dark:bg-red-400'}`}
                    style={{ width: `${Math.min(rule503020.savings.percentage, 100)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{t.savings.savingsDescription}</p>
              </div>
            </div>

            {/* Status message */}
            <div className={`mt-4 p-3 rounded-lg ${rule503020.isHealthy ? 'bg-green-50 dark:bg-green-950/30' : 'bg-amber-50 dark:bg-amber-950/30'}`}>
              <p className={`text-sm ${rule503020.isHealthy ? 'text-green-700 dark:text-green-300' : 'text-amber-700 dark:text-amber-300'}`}>
                {rule503020.isHealthy ? t.savings.congrats : t.savings.needsAttention}
              </p>
            </div>
          </div>

          {/* Diversification Section */}
          <div className="bg-card rounded-xl p-5 border border-border shadow-sm mb-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">{t.savings.diversification}</h2>
                <p className="text-sm text-muted-foreground">{t.savings.diversificationDescription}</p>
              </div>
              <button
                onClick={() => setShowAddAssetModal(true)}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 dark:bg-blue-500 rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
              >
                + {t.savings.addAsset}
              </button>
            </div>

            {assets.length === 0 ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                  💎
                </div>
                <p className="text-muted-foreground mb-2">{t.savings.noAssets}</p>
                <p className="text-sm text-muted-foreground/70">{t.savings.addFirstAsset}</p>
              </div>
            ) : (
              <>
                {/* Score */}
                <div className="mb-4 flex items-center gap-3">
                  <div className={`text-3xl font-bold ${getDiversificationScoreColor(diversification.score)}`}>
                    {diversification.score.toFixed(1)}
                  </div>
                  <div className="text-sm text-muted-foreground">{t.savings.scoreOutOf10}</div>
                </div>

                {/* Assets table */}
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left text-xs font-medium text-muted-foreground pb-2">{t.savings.assetType}</th>
                        <th className="text-left text-xs font-medium text-muted-foreground pb-2">{t.savings.assetName}</th>
                        <th className="text-right text-xs font-medium text-muted-foreground pb-2">{t.savings.amount}</th>
                        <th className="text-right text-xs font-medium text-muted-foreground pb-2">{t.savings.percentage}</th>
                        <th className="text-right text-xs font-medium text-muted-foreground pb-2">{t.savings.action}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assets.map((asset) => {
                        const totalAssets = assets.reduce((sum, a) => sum + a.amount, 0);
                        const percentage = totalAssets > 0 ? (asset.amount / totalAssets) * 100 : 0;
                        return (
                          <tr key={asset.id} className="border-b border-border hover:bg-accent">
                            <td className="py-3">
                              <span className="text-lg mr-2">{ASSET_ICONS[asset.assetType] || '💼'}</span>
                              <span className="text-sm text-foreground">{getAssetTypeLabel(asset.assetType)}</span>
                            </td>
                            <td className="py-3 text-sm text-foreground">{asset.name}</td>
                            <td className="py-3 text-right text-sm font-medium text-foreground">
                              {formatAmount(asset.amount, false)}
                            </td>
                            <td className="py-3 text-right text-sm text-muted-foreground">
                              {percentage.toFixed(1)}%
                            </td>
                            <td className="py-3 text-right">
                              <button
                                onClick={() => openEditModal(asset)}
                                className="p-1.5 text-muted-foreground hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg transition-colors"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDeleteAsset(asset)}
                                className="p-1.5 text-muted-foreground hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors ml-1"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Recommendations */}
                {diversification.recommendations.length > 0 && (
                  <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                    <p className="text-sm font-medium text-blue-700 dark:text-blue-300 mb-2">Recommendations:</p>
                    <ul className="text-sm text-blue-600 dark:text-blue-400 space-y-1">
                      {diversification.recommendations.map((rec, idx) => (
                        <li key={idx}>• {rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Calculators Section */}
          <div className="bg-card rounded-xl p-5 border border-border shadow-sm mb-6">
            <h2 className="text-lg font-semibold text-foreground mb-4">{t.savings.calculators}</h2>

            {/* Tab buttons */}
            <div className="flex gap-2 mb-4">
              <button
                onClick={() => setActiveCalculator('goal')}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  activeCalculator === 'goal'
                    ? 'bg-blue-600 dark:bg-blue-500 text-white shadow-md'
                    : 'bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground'
                }`}
              >
                {t.savings.savingsGoal}
              </button>
              <button
                onClick={() => setActiveCalculator('compound')}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  activeCalculator === 'compound'
                    ? 'bg-blue-600 dark:bg-blue-500 text-white shadow-md'
                    : 'bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground'
                }`}
              >
                {t.savings.compoundInterest}
              </button>
            </div>

            {/* Goal Calculator */}
            {activeCalculator === 'goal' && (
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">
                      {t.savings.targetAmount} ({settings.currency})
                    </label>
                    <input
                      type="number"
                      value={calcGoalAmount}
                      onChange={(e) => setCalcGoalAmount(e.target.value)}
                      className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">
                      {t.savings.deadline} (months)
                    </label>
                    <input
                      type="number"
                      value={calcGoalMonths}
                      onChange={(e) => setCalcGoalMonths(e.target.value)}
                      className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-foreground"
                    />
                  </div>
                </div>
                <div className="bg-blue-50 rounded-xl p-4 flex flex-col justify-center">
                  <p className="text-sm text-blue-600 mb-2">{t.savings.monthlySavingsNeeded}</p>
                  <p className="text-3xl font-bold text-blue-700">
                    {formatAmount(calculateMonthlySavingsNeeded(), false)}
                  </p>
                  <p className="text-xs text-blue-500 mt-2">/ month</p>
                </div>
              </div>
            )}

            {/* Compound Interest Calculator */}
            {activeCalculator === 'compound' && (
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">
                      {t.savings.initialCapital} ({settings.currency})
                    </label>
                    <input
                      type="number"
                      value={calcInitialCapital}
                      onChange={(e) => setCalcInitialCapital(e.target.value)}
                      className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">
                      {t.savings.monthlyContribution} ({settings.currency})
                    </label>
                    <input
                      type="number"
                      value={calcMonthlyContribution}
                      onChange={(e) => setCalcMonthlyContribution(e.target.value)}
                      className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">
                      {t.savings.annualRate} (%)
                    </label>
                    <input
                      type="number"
                      value={calcAnnualRate}
                      onChange={(e) => setCalcAnnualRate(e.target.value)}
                      step="0.1"
                      className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">
                      {t.savings.duration} ({t.savings.years})
                    </label>
                    <input
                      type="number"
                      value={calcYears}
                      onChange={(e) => setCalcYears(e.target.value)}
                      className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-foreground"
                    />
                  </div>
                </div>
                <div className="bg-green-50 rounded-xl p-4">
                  <div className="mb-4">
                    <p className="text-sm text-green-600 mb-1">{t.savings.finalAmount}</p>
                    <p className="text-3xl font-bold text-green-700">
                      {formatAmount(calculateCompoundInterest().finalAmount, false)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-green-600 mb-1">{t.savings.totalInterest}</p>
                    <p className="text-xl font-semibold text-green-600">
                      +{formatAmount(calculateCompoundInterest().totalInterest, false)}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Opportunities Section */}
          {opportunities.length > 0 && (
            <div className="bg-card rounded-xl p-5 border border-border shadow-sm">
              <h2 className="text-lg font-semibold text-foreground mb-1">{t.savings.opportunities}</h2>
              <p className="text-sm text-muted-foreground mb-4">{t.savings.opportunitiesDescription}</p>

              <div className="space-y-3">
                {opportunities.map((opp) => (
                  <div key={opp.id} className="p-4 bg-secondary rounded-lg border border-border">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-medium text-foreground">{opp.title}</h3>
                        <p className="text-sm text-muted-foreground mt-1">{opp.message}</p>
                      </div>
                      {opp.effortLevel && (
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${getEffortColor(opp.effortLevel)}`}>
                          {getEffortLabel(opp.effortLevel)}
                        </span>
                      )}
                    </div>
                    {opp.potentialSavings && (
                      <p className="text-sm text-green-600 dark:text-green-400 mt-2">
                        {t.savings.potentialSavingsYear}: {formatAmount(opp.potentialSavings * 12, false)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Asset Modal */}
      {(showAddAssetModal || editingAsset) && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto border border-border shadow-xl">
            <h2 className="text-xl font-bold text-foreground mb-4">
              {editingAsset ? t.savings.editAsset : t.savings.addAsset}
            </h2>

            {/* Asset Type */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-foreground mb-2">{t.savings.assetType}</label>
              <div className="grid grid-cols-3 gap-2">
                {ASSET_TYPES.map((type) => (
                  <button
                    key={type.value}
                    onClick={() => setFormAssetType(type.value)}
                    className={`p-3 rounded-xl border text-center transition-all ${
                      formAssetType === type.value
                        ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-950/50 ring-2 ring-blue-200 dark:ring-blue-800'
                        : 'border-border hover:border-primary/50 hover:bg-accent'
                    }`}
                  >
                    <span className="text-xl">{type.icon}</span>
                    <p className={`text-xs mt-1 ${
                      formAssetType === type.value
                        ? 'text-blue-700 dark:text-blue-300'
                        : 'text-muted-foreground'
                    }`}>
                      {getAssetTypeLabel(type.value)}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Name */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-foreground mb-1">{t.savings.assetName}</label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder={t.savings.assetNamePlaceholder}
                className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-foreground placeholder:text-muted-foreground"
              />
            </div>

            {/* Amount */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-foreground mb-1">
                {t.savings.amount} ({settings.currency})
              </label>
              <input
                type="number"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                placeholder="10000"
                min="0"
                step="0.01"
                className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-foreground placeholder:text-muted-foreground"
              />
            </div>

            {/* Acquisition Date */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-foreground mb-1">
                {t.savings.acquisitionDate}
              </label>
              <input
                type="date"
                value={formAcquisitionDate}
                onChange={(e) => setFormAcquisitionDate(e.target.value)}
                className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-foreground"
              />
            </div>

            {/* Notes */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-foreground mb-1">{t.savings.notes}</label>
              <textarea
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                rows={2}
                className="w-full px-4 py-2 border border-input bg-background rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 resize-none text-foreground placeholder:text-muted-foreground"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowAddAssetModal(false);
                  setEditingAsset(null);
                  resetForm();
                }}
                className="flex-1 py-2 text-foreground bg-secondary rounded-lg hover:bg-accent hover:text-accent-foreground transition-colors"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={editingAsset ? handleEditAsset : handleAddAsset}
                className="flex-1 py-2 text-white bg-blue-600 dark:bg-blue-500 rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
              >
                {t.common.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={hideToast} />
      )}
    </AppLayout>
  );
}
