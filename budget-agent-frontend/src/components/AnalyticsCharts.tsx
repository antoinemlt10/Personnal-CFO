'use client';

import { useEffect, useState } from 'react';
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
  Legend,
} from 'recharts';
import { formatAmount } from '@/lib/format';

interface BalanceHistory {
  month: string;
  balance: number;
  income: number;
  expenses: number;
}

interface CategoryData {
  category: string;
  total: number;
  percentage: number;
}

interface AnalyticsChartsProps {
  userId: string;
  isOpen: boolean;
  onClose: () => void;
}

// Couleurs pour le pie chart
const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

// Labels français
const CATEGORY_LABELS: Record<string, string> = {
  loyer: 'Loyer',
  courses: 'Courses',
  restaurants: 'Restaurants',
  transport: 'Transport',
  factures: 'Factures',
  loisirs: 'Loisirs',
  sante: 'Santé',
  abonnements: 'Abonnements',
  soins: 'Soins',
  assurance: 'Assurance',
};

export function AnalyticsCharts({ userId, isOpen, onClose }: AnalyticsChartsProps) {
  const [balanceHistory, setBalanceHistory] = useState<BalanceHistory[]>([]);
  const [categoryData, setCategoryData] = useState<CategoryData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;

    const fetchData = async () => {
      setIsLoading(true);
      const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

      try {
        // Fetch summary for categories
        const summaryRes = await fetch(
          `${API_URL}/api/summary?userId=${userId}&period=this_month`
        );
        const summaryData = await summaryRes.json();

        if (summaryData.categoryBreakdown) {
          setCategoryData(
            summaryData.categoryBreakdown.slice(0, 6).map((cat: CategoryData) => ({
              ...cat,
              name: CATEGORY_LABELS[cat.category] || cat.category,
            }))
          );
        }

        // Simuler l'historique des soldes (à remplacer par un vrai endpoint)
        // TODO: Créer GET /api/analytics/balance-history
        const mockHistory: BalanceHistory[] = [
          { month: 'Oct', balance: 1800, income: 3200, expenses: 1400 },
          { month: 'Nov', balance: 1500, income: 3200, expenses: 1700 },
          { month: 'Déc', balance: 2100, income: 3500, expenses: 1400 },
          { month: 'Jan', balance: summaryData.netBalance || 2000, income: summaryData.totalIncome || 3700, expenses: summaryData.totalExpenses || 1700 },
        ];
        setBalanceHistory(mockHistory);
      } catch (error) {
        console.error('Erreur chargement analytics:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [userId, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">📊</span>
            <h2 className="text-xl font-bold text-gray-900">Vue d'ensemble</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {/* Graphique évolution du solde */}
              <div className="bg-gray-50 rounded-xl p-4">
                <h3 className="text-sm font-medium text-gray-700 mb-4">
                  Évolution du solde (4 derniers mois)
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={balanceHistory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 12, fill: '#6B7280' }}
                      />
                      <YAxis
                        tick={{ fontSize: 12, fill: '#6B7280' }}
                        tickFormatter={(value) => `${value} €`}
                      />
                      <Tooltip
                        formatter={(value) => formatAmount(Number(value) || 0, false)}
                        labelStyle={{ color: '#374151' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="balance"
                        name="Solde"
                        stroke="#3B82F6"
                        strokeWidth={3}
                        dot={{ fill: '#3B82F6', strokeWidth: 2 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="income"
                        name="Revenus"
                        stroke="#10B981"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                      />
                      <Line
                        type="monotone"
                        dataKey="expenses"
                        name="Dépenses"
                        stroke="#EF4444"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Graphique dépenses par catégorie */}
              <div className="bg-gray-50 rounded-xl p-4">
                <h3 className="text-sm font-medium text-gray-700 mb-4">
                  Dépenses par catégorie (ce mois)
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        fill="#8884d8"
                        paddingAngle={2}
                        dataKey="total"
                        nameKey="name"
                        label={({ name, percent }) =>
                          `${name} (${Math.round((percent || 0) * 100)}%)`
                        }
                        labelLine={false}
                      >
                        {categoryData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={COLORS[index % COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => formatAmount(Number(value) || 0, false)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Légende custom */}
                <div className="mt-4 flex flex-wrap gap-2 justify-center">
                  {categoryData.map((cat, index) => (
                    <div key={cat.category} className="flex items-center gap-1.5 text-xs">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      />
                      <span className="text-gray-600">
                        {CATEGORY_LABELS[cat.category] || cat.category}
                      </span>
                      <span className="font-semibold text-gray-900">
                        {formatAmount(cat.total, false)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Stats récap */}
          {!isLoading && balanceHistory.length > 0 && (
            <div className="mt-6 grid grid-cols-3 gap-4">
              <div className="bg-green-50 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">Revenus moyens</p>
                <p className="text-lg font-bold text-green-600">
                  {formatAmount(
                    balanceHistory.reduce((acc, h) => acc + h.income, 0) /
                      balanceHistory.length,
                    false
                  )}
                </p>
              </div>
              <div className="bg-red-50 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">Dépenses moyennes</p>
                <p className="text-lg font-bold text-red-600">
                  {formatAmount(
                    balanceHistory.reduce((acc, h) => acc + h.expenses, 0) /
                      balanceHistory.length,
                    false
                  )}
                </p>
              </div>
              <div className="bg-blue-50 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">Épargne moyenne</p>
                <p className="text-lg font-bold text-blue-600">
                  {formatAmount(
                    balanceHistory.reduce((acc, h) => acc + h.balance, 0) /
                      balanceHistory.length,
                    false
                  )}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
