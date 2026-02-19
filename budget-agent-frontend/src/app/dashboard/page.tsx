'use client';

import { AppLayout } from '@/components/AppLayout';
import { Dashboard } from '@/components/Dashboard/Dashboard';
import { useAuth } from '@/context/AuthContext';

const DEMO_USER_ID = 'user-test-001';

export default function DashboardPage() {
  const { user } = useAuth();
  const userId = user?.id || DEMO_USER_ID;

  return (
    <AppLayout>
      {/* Contenu principal du dashboard */}
      <Dashboard userId={userId} />
    </AppLayout>
  );
}

