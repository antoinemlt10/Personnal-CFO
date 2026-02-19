'use client';

import { AppLayout } from '@/components/AppLayout';

export default function BudgetEditPage() {
  return (
    <AppLayout>
      <div className="min-h-screen bg-background p-4 sm:p-6 lg:p-8">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold text-foreground mb-2">✏️ Modifier budget</h1>
          <p className="text-muted-foreground mb-8">Cette page est en cours de développement</p>

          <div className="bg-card rounded-xl p-8 border border-border text-center">
            <p className="text-muted-foreground">
              Édition des limites budgétaires par catégorie à venir.
            </p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

