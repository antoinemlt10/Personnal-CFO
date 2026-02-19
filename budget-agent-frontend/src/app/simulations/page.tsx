'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/hooks/useTranslation';
import { Toast, useToast } from '@/components/Toast';
import { useSimulationData } from '@/context/SimulationContext';
import type { BudgetSimulation } from '@/types/simulation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

export default function SimulationsPage() {
  const { user } = useAuth();
  const { formatAmount, settings } = useSettings();
  const { t, language } = useTranslation();
  const { toast, showToast, hideToast } = useToast();
  const { setSimulationData } = useSimulationData();
  const router = useRouter();
  const userId = user?.id || DEMO_USER_ID;

  const [simulations, setSimulations] = useState<BudgetSimulation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Charger les simulations
  useEffect(() => {
    loadSimulations();
  }, [userId]);

  const loadSimulations = async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`${API_URL}/api/simulations?userId=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setSimulations(data.simulations || []);
      } else {
        showToast(language === 'en' ? 'Failed to load simulations' : 'Erreur lors du chargement', 'error');
      }
    } catch (error) {
      console.error('Erreur chargement simulations:', error);
      showToast(language === 'en' ? 'Failed to load simulations' : 'Erreur lors du chargement', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Appliquer une simulation
  const handleApplySimulation = async (simulation: BudgetSimulation) => {
    if (!confirm(language === 'en' 
      ? 'Apply this simulation to your real budgets?'
      : 'Appliquer cette simulation à tes budgets réels ?')) {
      return;
    }

    try {
      // TODO: Implémenter l'application des budgets réels
      // Pour l'instant, on affiche juste un message
      showToast(
        language === 'en' 
          ? '✅ Simulation applied! (Feature coming soon)'
          : '✅ Simulation appliquée ! (Fonctionnalité à venir)',
        'success'
      );
    } catch (error) {
      console.error('Erreur application simulation:', error);
      showToast(language === 'en' ? 'Failed to apply simulation' : 'Erreur lors de l\'application', 'error');
    }
  };

  // Voir une simulation (retour au Budget Simulator)
  const handleViewSimulation = (simulation: BudgetSimulation) => {
    // Préparer les données pour le context
    const simData = {
      categories: simulation.categories.map(cat => ({
        name: cat.name,
        recommended: cat.recommended,
        current: cat.simulated,
        difference: cat.difference,
      })),
      totalRecommended: simulation.metadata.totalRecommended,
      totalCurrent: simulation.metadata.totalSimulated,
      totalDifference: simulation.metadata.totalSavings,
    };

    setSimulationData(simData);
    router.push('/budget-simulator');
  };

  // Supprimer une simulation
  const handleDeleteSimulation = async (id: string) => {
    if (!confirm(language === 'en' 
      ? 'Delete this simulation?'
      : 'Supprimer cette simulation ?')) {
      return;
    }

    try {
      setDeletingId(id);
      const res = await fetch(`${API_URL}/api/simulations/${id}?userId=${userId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        showToast(language === 'en' ? '✅ Simulation deleted' : '✅ Simulation supprimée', 'success');
        loadSimulations();
      } else {
        showToast(language === 'en' ? 'Failed to delete' : 'Erreur lors de la suppression', 'error');
      }
    } catch (error) {
      console.error('Erreur suppression simulation:', error);
      showToast(language === 'en' ? 'Failed to delete' : 'Erreur lors de la suppression', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  // Formater la date
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString(language === 'en' ? 'en-US' : 'fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-background p-4 sm:p-6 lg:p-8">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-foreground mb-2">
              📊 {language === 'en' ? 'My Budget Simulations' : 'Mes Simulations Budgétaires'}
            </h1>
            <p className="text-muted-foreground">
              {language === 'en'
                ? 'View, compare, and apply your saved budget simulations'
                : 'Consulte, compare et applique tes simulations budgétaires sauvegardées'}
            </p>
          </div>

          {/* Loading */}
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
            </div>
          ) : simulations.length === 0 ? (
            /* Empty state */
            <div className="bg-card rounded-xl p-12 text-center border border-border">
              <span className="text-6xl mb-4 block">📊</span>
              <h2 className="text-xl font-semibold text-foreground mb-2">
                {language === 'en' ? 'No simulations yet' : 'Aucune simulation sauvegardée'}
              </h2>
              <p className="text-muted-foreground mb-6">
                {language === 'en'
                  ? 'Create a budget simulation in the Budget Simulator and save it to see it here.'
                  : 'Crée une simulation dans le Budget Simulator et sauvegarde-la pour la voir ici.'}
              </p>
              <button
                onClick={() => router.push('/budget-simulator')}
                className="px-6 py-3 bg-blue-600 dark:bg-blue-500 text-white rounded-xl hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
              >
                {language === 'en' ? 'Go to Budget Simulator' : 'Aller au Budget Simulator'}
              </button>
            </div>
          ) : (
            /* Table */
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-secondary border-b border-border">
                    <tr>
                      <th className="text-left px-6 py-4 text-sm font-semibold text-foreground">
                        {language === 'en' ? 'Name' : 'Nom'}
                      </th>
                      <th className="text-left px-6 py-4 text-sm font-semibold text-foreground">
                        {language === 'en' ? 'Date' : 'Date'}
                      </th>
                      <th className="text-right px-6 py-4 text-sm font-semibold text-foreground">
                        {language === 'en' ? 'Savings' : 'Économies'}
                      </th>
                      <th className="text-right px-6 py-4 text-sm font-semibold text-foreground">
                        {language === 'en' ? 'Total Budget' : 'Budget Total'}
                      </th>
                      <th className="text-center px-6 py-4 text-sm font-semibold text-foreground">
                        {language === 'en' ? 'Actions' : 'Actions'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {simulations.map((sim) => {
                      const savings = sim.metadata.totalSavings;
                      const isPositive = savings < 0; // Négatif = économies
                      
                      return (
                        <tr key={sim.id} className="hover:bg-accent transition-colors">
                          <td className="px-6 py-4">
                            <p className="font-medium text-foreground">{sim.name}</p>
                            {sim.metadata.templateType && (
                              <p className="text-xs text-muted-foreground mt-1">
                                {sim.metadata.templateType === 'conservative' && '🛡️ '}
                                {sim.metadata.templateType === 'balanced' && '⚖️ '}
                                {sim.metadata.templateType === 'ambitious' && '🚀 '}
                                {sim.metadata.templateType}
                              </p>
                            )}
                          </td>
                          <td className="px-6 py-4 text-muted-foreground">
                            {formatDate(sim.createdAt)}
                          </td>
                          <td className={`px-6 py-4 text-right font-semibold ${
                            isPositive
                              ? 'text-green-600 dark:text-green-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}>
                            {isPositive ? '+' : ''}{formatAmount(Math.abs(savings), false)}
                          </td>
                          <td className="px-6 py-4 text-right text-foreground">
                            {formatAmount(sim.metadata.totalSimulated, false)}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleViewSimulation(sim)}
                                className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors"
                                title={language === 'en' ? 'View' : 'Voir'}
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleApplySimulation(sim)}
                                className="p-2 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/50 rounded-lg transition-colors"
                                title={language === 'en' ? 'Apply' : 'Appliquer'}
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDeleteSimulation(sim.id)}
                                disabled={deletingId === sim.id}
                                className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors disabled:opacity-50"
                                title={language === 'en' ? 'Delete' : 'Supprimer'}
                              >
                                {deletingId === sim.id ? (
                                  <div className="animate-spin h-5 w-5 border-2 border-red-600 border-t-transparent rounded-full" />
                                ) : (
                                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Toast */}
        {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}
      </div>
    </AppLayout>
  );
}
