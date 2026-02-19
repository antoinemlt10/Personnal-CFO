'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function BudgetCategoriesPage() {
  const router = useRouter();

  useEffect(() => {
    // Route supprimée du menu: on redirige vers /budget (vue consolidée)
    router.replace('/budget');
  }, [router]);

  return null;
}
