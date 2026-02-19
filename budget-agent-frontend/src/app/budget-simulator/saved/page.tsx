'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function BudgetSimulatorSavedPage() {
  const router = useRouter();
  
  useEffect(() => {
    // Redirection automatique vers la page des simulations
    router.replace('/simulations');
  }, [router]);
  
  return null; // Pas de rendu, juste redirection
}
