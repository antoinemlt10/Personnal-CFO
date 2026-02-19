'use client';

import { useRef, useEffect } from 'react';
import { type BudgetNudge, getNudgeIcon } from '@/lib/simulationUtils';
import { useSettings } from '@/context/SettingsContext';

interface AlertsPanelProps {
  alerts: BudgetNudge[];
  isOpen: boolean;
  onClose: () => void;
  onAlertClick?: (alert: BudgetNudge) => void;
}

export function AlertsPanel({ alerts, isOpen, onClose, onAlertClick }: AlertsPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const { settings } = useSettings();
  const language = settings.language === 'en' ? 'en' : 'fr';

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose]);

  // Close on escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
    }
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const criticalAlerts = alerts.filter(a => a.severity === 'critical');
  const warningAlerts = alerts.filter(a => a.severity === 'warning');
  const infoAlerts = alerts.filter(a => a.severity === 'info');

  const getSeverityStyles = (severity: BudgetNudge['severity']) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-50 border-l-4 border-red-500 dark:bg-red-900/20 dark:border-red-400';
      case 'warning':
        return 'bg-amber-50 border-l-4 border-amber-500 dark:bg-amber-900/20 dark:border-amber-400';
      case 'info':
        return 'bg-blue-50 border-l-4 border-blue-500 dark:bg-blue-900/20 dark:border-blue-400';
    }
  };

  const getSeverityTextColor = (severity: BudgetNudge['severity']) => {
    switch (severity) {
      case 'critical':
        return 'text-red-800 dark:text-red-300';
      case 'warning':
        return 'text-amber-800 dark:text-amber-300';
      case 'info':
        return 'text-blue-800 dark:text-blue-300';
    }
  };

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white dark:bg-card shadow-xl rounded-xl border border-border z-[110] overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-gray-50 dark:bg-secondary/50">
        <div className="flex items-center gap-2">
          <span className="text-lg">🔔</span>
          <h3 className="font-semibold text-gray-900 dark:text-gray-100">
            {language === 'fr' ? 'Alertes Budget' : 'Budget Alerts'}
          </h3>
          {alerts.filter(a => a.severity !== 'info').length > 0 && (
            <span className="px-2 py-0.5 bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 text-xs font-medium rounded-full">
              {alerts.filter(a => a.severity !== 'info').length}
            </span>
          )}
        </div>
        <button
          onClick={onClose}
          className="p-1 text-muted-foreground hover:text-foreground hover:bg-accent rounded transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="max-h-96 overflow-y-auto">
        {alerts.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <span className="text-3xl mb-2 block">✅</span>
            <p className="text-sm text-gray-900 dark:text-gray-100">
              {language === 'fr' ? 'Aucune alerte pour le moment' : 'No alerts at the moment'}
            </p>
            <p className="text-xs text-gray-700 dark:text-gray-300 mt-1">
              {language === 'fr' ? 'Votre budget semble équilibré !' : 'Your budget looks balanced!'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {/* Critical alerts first */}
            {criticalAlerts.map(alert => (
              <AlertItem
                key={alert.id}
                alert={alert}
                styles={getSeverityStyles(alert.severity)}
                textColor={getSeverityTextColor(alert.severity)}
                onClick={() => onAlertClick?.(alert)}
              />
            ))}
            {/* Warning alerts */}
            {warningAlerts.map(alert => (
              <AlertItem
                key={alert.id}
                alert={alert}
                styles={getSeverityStyles(alert.severity)}
                textColor={getSeverityTextColor(alert.severity)}
                onClick={() => onAlertClick?.(alert)}
              />
            ))}
            {/* Info alerts (positive) */}
            {infoAlerts.map(alert => (
              <AlertItem
                key={alert.id}
                alert={alert}
                styles={getSeverityStyles(alert.severity)}
                textColor={getSeverityTextColor(alert.severity)}
                onClick={() => onAlertClick?.(alert)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      {alerts.length > 0 && (
        <div className="px-4 py-2.5 bg-gray-50 dark:bg-secondary/50 border-t border-border text-center">
          <p className="text-xs text-gray-700 dark:text-gray-300">
            {language === 'fr'
              ? 'Cliquez sur une alerte pour en savoir plus'
              : 'Click an alert to learn more'}
          </p>
        </div>
      )}
    </div>
  );
}

function AlertItem({
  alert,
  styles,
  textColor,
  onClick,
}: {
  alert: BudgetNudge;
  styles: string;
  textColor: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-4 py-3 hover:bg-accent transition-colors ${styles}`}
    >
      <div className="flex items-start gap-3">
        <span className="text-lg flex-shrink-0 mt-0.5">
          {getNudgeIcon(alert.severity)}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className={`font-medium text-sm ${textColor}`}>
              {alert.title}
            </p>
            {alert.triggerValue && (
              <span className="px-1.5 py-0.5 bg-secondary text-secondary-foreground text-xs rounded">
                {alert.triggerValue}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-800 dark:text-gray-200 mt-1 line-clamp-2">
            {alert.message}
          </p>
          {alert.suggestion && (
            <p className="text-xs text-gray-700 dark:text-gray-300 mt-1.5 italic flex items-start gap-1">
              <span>💡</span>
              <span className="line-clamp-1">{alert.suggestion}</span>
            </p>
          )}
        </div>
      </div>
    </button>
  );
}
