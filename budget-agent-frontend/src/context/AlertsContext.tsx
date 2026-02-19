'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { type BudgetNudge } from '@/lib/simulationUtils';

interface AlertsContextType {
  alerts: BudgetNudge[];
  setAlerts: (alerts: BudgetNudge[]) => void;
  clearAlerts: () => void;
  alertCount: number;
  hasUnreadAlerts: boolean;
  markAlertsAsRead: () => void;
}

const AlertsContext = createContext<AlertsContextType | undefined>(undefined);

export function AlertsProvider({ children }: { children: ReactNode }) {
  const [alerts, setAlertsState] = useState<BudgetNudge[]>([]);
  const [hasUnreadAlerts, setHasUnreadAlerts] = useState(false);

  const setAlerts = useCallback((newAlerts: BudgetNudge[]) => {
    setAlertsState(newAlerts);
    // Mark as unread only if there are critical or warning alerts
    const hasImportantAlerts = newAlerts.some(a => a.severity !== 'info');
    setHasUnreadAlerts(hasImportantAlerts);
  }, []);

  const clearAlerts = useCallback(() => {
    setAlertsState([]);
    setHasUnreadAlerts(false);
  }, []);

  const markAlertsAsRead = useCallback(() => {
    setHasUnreadAlerts(false);
  }, []);

  // Count only warning and critical alerts for the badge
  const alertCount = alerts.filter(a => a.severity !== 'info').length;

  return (
    <AlertsContext.Provider
      value={{
        alerts,
        setAlerts,
        clearAlerts,
        alertCount,
        hasUnreadAlerts,
        markAlertsAsRead,
      }}
    >
      {children}
    </AlertsContext.Provider>
  );
}

export function useAlerts() {
  const context = useContext(AlertsContext);
  if (context === undefined) {
    throw new Error('useAlerts must be used within an AlertsProvider');
  }
  return context;
}
