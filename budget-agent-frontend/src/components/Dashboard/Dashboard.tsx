import React from 'react';
import { useDashboard } from '@/hooks/useDashboard';
import { KPICard } from './KPICard';
import { BankAccounts } from './BankAccounts';
import { AnomaliesAlert } from './AnomaliesAlert';
import { MiniChart } from './MiniChart';

interface DashboardProps {
  userId: string;
}

export const Dashboard: React.FC<DashboardProps> = ({ userId }) => {
  const { data, isLoading, error } = useDashboard(userId);

  return (
    <section className="px-4 sm:px-6 pt-4 pb-2 max-w-6xl mx-auto w-full">

      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4 sm:mb-5">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-border bg-card p-4 sm:p-5 animate-pulse space-y-3"
            >
              <div className="h-3 w-24 bg-muted rounded" />
              <div className="h-7 w-32 bg-muted rounded" />
              <div className="h-3 w-16 bg-muted rounded" />
            </div>
          ))}
        </div>
      )}

      {error && !isLoading && (
        <div className="mb-4 rounded-2xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          ⚠️ Impossible de charger le dashboard pour le moment.
        </div>
      )}

      {data && !isLoading && (
        <>
          {/* KPI cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-4 sm:mb-6">
            <KPICard
              title="Solde total"
              value={data.kpi.totalBalance.toLocaleString('fr-FR')}
              unit="€"
              icon="💼"
              color="blue"
            />
            <KPICard
              title="Dépenses (mois)"
              value={data.kpi.monthlyExpenses.toLocaleString('fr-FR')}
              unit={`€ / ${data.kpi.monthlyExpensesLimit.toLocaleString('fr-FR')} €`}
              icon="💸"
              color="red"
            />
            <KPICard
              title="Épargne du mois"
              value={data.kpi.monthlySavings.toLocaleString('fr-FR')}
              unit="€"
              trend={data.kpi.savingsRate}
              icon="📈"
              color="green"
            />
            <KPICard
              title="Objectifs atteints"
              value={`${data.kpi.goalsCompleted}/${data.kpi.goalsTotal}`}
              unit={`(${Math.round(
                (data.kpi.goalsCompleted / data.kpi.goalsTotal) * 100
              )}%)`}
              icon="🎯"
              color="orange"
            />
          </div>

          {/* Middle sections */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4 mb-4 sm:mb-6">
            <div className="lg:col-span-2 space-y-3 sm:space-y-4">
              <BankAccounts accounts={data.accounts} />
              <AnomaliesAlert anomalies={data.anomalies} />
            </div>
            <div>
              <MiniChart
                data={data.miniChart}
                title="Évolution du solde net (7 derniers jours)"
              />
            </div>
          </div>
        </>
      )}
    </section>
  );
};

