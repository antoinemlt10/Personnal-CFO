import { useEffect, useState } from 'react';
import { BankAccount } from '@/components/Dashboard/BankAccounts';
import { Anomaly } from '@/components/Dashboard/AnomaliesAlert';
import { MiniChartPoint } from '@/components/Dashboard/MiniChart';

interface DashboardKPI {
  totalBalance: number;
  monthlyExpenses: number;
  monthlyExpensesLimit: number;
  monthlySavings: number;
  savingsRate: number;
  goalsCompleted: number;
  goalsTotal: number;
}

interface DashboardData {
  kpi: DashboardKPI;
  accounts: BankAccount[];
  anomalies: Anomaly[];
  miniChart: MiniChartPoint[];
}

interface UseDashboardResult {
  data: DashboardData | null;
  isLoading: boolean;
  error: string | null;
}

// Pour l'instant, on utilise des FAKE DATA cohérentes avec le reste du mode démo.
// On pourra ensuite brancher ces données sur de vrais endpoints /api/dashboard/*.
export function useDashboard(userId: string): UseDashboardResult {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function load() {
      try {
        setIsLoading(true);
        setError(null);

        // FAKE DATA pour la démo
        // Cohérent avec les données de savings/page.tsx
        const fakeData: DashboardData = {
          kpi: {
            totalBalance: 15000,
            monthlyExpenses: 2700,
            monthlyExpensesLimit: 3000,
            monthlySavings: 500,
            savingsRate: 15.6,
            goalsCompleted: 1,
            goalsTotal: 3,
          },
          accounts: [
            {
              id: 'acc-1',
              name: 'Compte courant',
              bank: 'Banque X',
              type: 'checking',
              balance: 10000,
              currency: 'EUR',
            },
            {
              id: 'acc-2',
              name: 'Livret A',
              bank: 'Banque Y',
              type: 'savings',
              balance: 5000,
              currency: 'EUR',
            },
          ],
          anomalies: [
            {
              id: 'anom-1',
              type: 'budget_exceeded',
              title: 'Budget shopping dépassé',
              message: 'Vous avez dépensé 252 € sur un budget de 200 € (-26%) pour le shopping.',
              severity: 'warning',
            },
            {
              id: 'anom-2',
              type: 'unusual_expense',
              title: 'Dépense inhabituelle détectée',
              message: 'Pizza Hut : 32 €, supérieur à votre moyenne de 18 € pour ce type de dépense.',
              severity: 'warning',
            },
            {
              id: 'anom-3',
              type: 'positive_change',
              title: 'Restaurants en baisse',
              message: 'Vos dépenses restaurants ont baissé de 15% vs le mois dernier.',
              severity: 'success',
            },
          ],
          miniChart: [
            { date: 'J-6', value: 14250 },
            { date: 'J-5', value: 14320 },
            { date: 'J-4', value: 13980 },
            { date: 'J-3', value: 14100 },
            { date: 'J-2', value: 14950 },
            { date: 'J-1', value: 15120 },
            { date: 'J', value: 15000 },
          ],
        };

        if (!isMounted) return;
        setData(fakeData);
      } catch (err) {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : 'Erreur inconnue');
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    load();

    return () => {
      isMounted = false;
    };
  }, [userId]);

  return { data, isLoading, error };
}

