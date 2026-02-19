'use client';

import { createContext, useContext, useState, ReactNode } from 'react';

interface BudgetCategory {
  category: string;
  recommended: number;
  current: number;
  difference: number;
}

interface SimulationData {
  categories: Array<{
    name: string;
    recommended: number;
    current: number;
    difference: number;
  }>;
  totalRecommended: number;
  totalCurrent: number;
  totalDifference: number;
}

interface SimulationContextType {
  simulationData: SimulationData | null;
  setSimulationData: (data: SimulationData | null) => void;
}

const SimulationContext = createContext<SimulationContextType | undefined>(undefined);

export function SimulationProvider({ children }: { children: ReactNode }) {
  const [simulationData, setSimulationData] = useState<SimulationData | null>(null);

  return (
    <SimulationContext.Provider value={{ simulationData, setSimulationData }}>
      {children}
    </SimulationContext.Provider>
  );
}

export function useSimulationData() {
  const context = useContext(SimulationContext);
  if (context === undefined) {
    throw new Error('useSimulationData must be used within a SimulationProvider');
  }
  return context;
}
