'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function BudgetAlertsPage() {
  const router = useRouter();

  useEffect(() => {
    // Route supprimée du menu: alertes intégrées dans /budget (toggle "alertes uniquement")
    router.replace('/budget');
  }, [router]);

  return null;
}
