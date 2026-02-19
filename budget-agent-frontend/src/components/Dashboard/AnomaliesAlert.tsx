import React from 'react';

export type AnomalyType = 'budget_exceeded' | 'unusual_expense' | 'positive_change';

export type AnomalySeverity = 'warning' | 'error' | 'success';

export interface Anomaly {
  id: string;
  type: AnomalyType;
  title: string;
  message: string;
  severity: AnomalySeverity;
  timestamp?: string;
}

interface AnomaliesAlertProps {
  anomalies: Anomaly[];
}

const SEVERITY_STYLES: Record<AnomalySeverity, string> = {
  warning: 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-900/20 dark:border-amber-500/60 dark:text-amber-100',
  error: 'bg-red-50 border-red-200 text-red-800 dark:bg-red-900/20 dark:border-red-500/60 dark:text-red-100',
  success: 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-900/20 dark:border-emerald-500/60 dark:text-emerald-100',
};

const TYPE_ICON: Record<AnomalyType, string> = {
  budget_exceeded: '⚠️',
  unusual_expense: '🔍',
  positive_change: '✅',
};

export const AnomaliesAlert: React.FC<AnomaliesAlertProps> = ({ anomalies }) => {
  const visible = anomalies.slice(0, 3);
  const hasMore = anomalies.length > 3;

  return (
    <section className="rounded-2xl border border-border bg-card shadow-sm p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <span>🚨 Anomalies & alertes</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Événements à surveiller sur vos dépenses récentes
          </p>
        </div>
        {anomalies.length > 0 && (
          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-300 text-xs font-medium">
            {anomalies.length} alerte{anomalies.length > 1 ? 's' : ''}
          </span>
        )}
      </div>

      {anomalies.length === 0 ? (
        <div className="rounded-xl border border-dashed border-emerald-400/60 bg-emerald-50/40 dark:bg-emerald-900/10 px-3 py-3 flex items-start gap-2">
          <span className="text-lg">✅</span>
          <div>
            <p className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
              RAS pour le moment
            </p>
            <p className="text-xs text-emerald-700 dark:text-emerald-300/80 mt-0.5">
              Aucun dépassement majeur ni dépense inhabituelle détectée.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((anomaly) => (
            <div
              key={anomaly.id}
              className={`rounded-xl border px-3 py-2.5 flex items-start gap-2 ${SEVERITY_STYLES[anomaly.severity]}`}
            >
              <span className="text-lg mt-0.5">
                {TYPE_ICON[anomaly.type]}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">
                  {anomaly.title}
                </p>
                <p className="text-xs mt-0.5 line-clamp-2">
                  {anomaly.message}
                </p>
                {anomaly.timestamp && (
                  <p className="text-[11px] mt-1 opacity-80">
                    {anomaly.timestamp}
                  </p>
                )}
              </div>
            </div>
          ))}

          {hasMore && (
            <button
              type="button"
              className="w-full mt-1 text-xs text-primary hover:text-primary/80 text-right underline underline-offset-2"
            >
              Voir toutes les alertes
            </button>
          )}
        </div>
      )}
    </section>
  );
};

