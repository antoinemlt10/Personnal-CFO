'use client';

import { useState, useEffect, useCallback } from 'react';
import { AppLayout } from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { Toast, useToast } from '@/components/Toast';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

interface Goal {
  id: string;
  title: string;
  description: string | null;
  type: 'savings' | 'debt' | 'budget' | 'custom';
  targetAmount: number;
  currentAmount: number;
  progress: number;
  currency: string;
  deadline: string | null;
  status: 'active' | 'completed' | 'abandoned';
  createdAt: string;
}

const GOAL_TYPES = [
  { value: 'savings', label: 'Épargne', icon: '💰', description: 'Objectif d\'épargne' },
  { value: 'debt', label: 'Remboursement', icon: '💳', description: 'Rembourser une dette' },
  { value: 'budget', label: 'Budget', icon: '📊', description: 'Limiter les dépenses' },
  { value: 'custom', label: 'Personnalisé', icon: '🎯', description: 'Autre objectif' },
];

const TYPE_ICONS: Record<string, string> = {
  savings: '💰',
  debt: '💳',
  budget: '📊',
  custom: '🎯',
};

export default function GoalsPage() {
  const { user } = useAuth();
  const { formatAmount, settings } = useSettings();
  const { toast, showToast, hideToast } = useToast();
  const userId = user?.id || DEMO_USER_ID;

  const [goals, setGoals] = useState<Goal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [showCompleted, setShowCompleted] = useState(false);

  // Form state
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formType, setFormType] = useState<string>('savings');
  const [formTargetAmount, setFormTargetAmount] = useState('');
  const [formDeadline, setFormDeadline] = useState('');

  // Progress modal state
  const [progressGoal, setProgressGoal] = useState<Goal | null>(null);
  const [progressAmount, setProgressAmount] = useState('');

  const fetchGoals = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/goals?userId=${userId}&status=all`);
      if (response.ok) {
        const data = await response.json();
        setGoals(data.goals || []);
      }
    } catch (error) {
      console.error('Erreur fetch goals:', error);
      showToast('Erreur lors du chargement des objectifs', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [userId, showToast]);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const handleAddGoal = async () => {
    if (!formTitle.trim()) {
      showToast('Le titre est requis', 'error');
      return;
    }
    if (!formTargetAmount || isNaN(Number(formTargetAmount)) || Number(formTargetAmount) <= 0) {
      showToast('Le montant cible doit être positif', 'error');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/goals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          title: formTitle,
          description: formDescription || null,
          type: formType,
          targetAmount: Number(formTargetAmount),
          currency: settings.currency,
          deadline: formDeadline || null,
        }),
      });

      if (response.ok) {
        showToast('Objectif créé', 'success');
        setShowAddModal(false);
        resetForm();
        fetchGoals();
      } else {
        const data = await response.json();
        showToast(data.error || 'Erreur lors de la création', 'error');
      }
    } catch (error) {
      showToast('Erreur lors de la création', 'error');
    }
  };

  const handleEditGoal = async () => {
    if (!editingGoal) return;

    try {
      const response = await fetch(`${API_URL}/api/goals/${editingGoal.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formTitle,
          description: formDescription || null,
          targetAmount: Number(formTargetAmount),
          deadline: formDeadline || null,
        }),
      });

      if (response.ok) {
        showToast('Objectif modifié', 'success');
        setEditingGoal(null);
        resetForm();
        fetchGoals();
      } else {
        const data = await response.json();
        showToast(data.error || 'Erreur lors de la modification', 'error');
      }
    } catch (error) {
      showToast('Erreur lors de la modification', 'error');
    }
  };

  const handleUpdateProgress = async () => {
    if (!progressGoal) return;

    try {
      const response = await fetch(`${API_URL}/api/goals/${progressGoal.id}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentAmount: Number(progressAmount),
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.goal.status === 'completed') {
          showToast('Objectif atteint ! 🎉', 'success');
        } else {
          showToast('Progression mise à jour', 'success');
        }
        setProgressGoal(null);
        setProgressAmount('');
        fetchGoals();
      } else {
        const data = await response.json();
        showToast(data.error || 'Erreur lors de la mise à jour', 'error');
      }
    } catch (error) {
      showToast('Erreur lors de la mise à jour', 'error');
    }
  };

  const handleDeleteGoal = async (goal: Goal) => {
    if (!confirm(`Supprimer l'objectif "${goal.title}" ?`)) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/goals/${goal.id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        showToast('Objectif supprimé', 'success');
        fetchGoals();
      } else {
        const data = await response.json();
        showToast(data.error || 'Erreur lors de la suppression', 'error');
      }
    } catch (error) {
      showToast('Erreur lors de la suppression', 'error');
    }
  };

  const handleMarkCompleted = async (goal: Goal) => {
    try {
      const response = await fetch(`${API_URL}/api/goals/${goal.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed' }),
      });

      if (response.ok) {
        showToast('Objectif marqué comme terminé ! 🎉', 'success');
        fetchGoals();
      }
    } catch (error) {
      showToast('Erreur', 'error');
    }
  };

  const openEditModal = (goal: Goal) => {
    setEditingGoal(goal);
    setFormTitle(goal.title);
    setFormDescription(goal.description || '');
    setFormType(goal.type);
    setFormTargetAmount(String(goal.targetAmount));
    setFormDeadline(goal.deadline ? goal.deadline.split('T')[0] : '');
  };

  const openProgressModal = (goal: Goal) => {
    setProgressGoal(goal);
    setProgressAmount(String(goal.currentAmount));
  };

  const resetForm = () => {
    setFormTitle('');
    setFormDescription('');
    setFormType('savings');
    setFormTargetAmount('');
    setFormDeadline('');
  };

  // Format deadline as countdown
  const formatDeadline = (deadline: string | null): string | null => {
    if (!deadline) return null;
    const deadlineDate = new Date(deadline);
    const now = new Date();
    const diffDays = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return 'Dépassé';
    if (diffDays === 0) return "Aujourd'hui";
    if (diffDays === 1) return 'Demain';
    if (diffDays <= 7) return `J-${diffDays}`;
    return deadlineDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  const activeGoals = goals.filter((g) => g.status === 'active');
  const completedGoals = goals.filter((g) => g.status === 'completed');

  return (
    <AppLayout>
      <div className="min-h-screen bg-background p-4 sm:p-6">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Mes objectifs</h1>
              <p className="text-sm text-muted-foreground">Suis tes objectifs financiers</p>
            </div>
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 dark:bg-blue-500 rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
            >
              + Nouvel objectif
            </button>
          </div>

          {/* Loading */}
          {isLoading && (
            <div className="flex justify-center py-12">
              <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
            </div>
          )}

          {/* Active Goals */}
          {!isLoading && (
            <>
              {activeGoals.length === 0 ? (
                <div className="text-center py-12 bg-card rounded-2xl border border-border shadow-sm">
                  <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                    🎯
                  </div>
                  <p className="text-muted-foreground mb-4">Aucun objectif en cours</p>
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="px-4 py-2 text-sm font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-950/70 transition-colors"
                  >
                    Créer mon premier objectif
                  </button>
                </div>
              ) : (
                <div className="grid gap-4">
                  {activeGoals.map((goal) => (
                    <div
                      key={goal.id}
                      className="bg-card rounded-xl p-5 border border-border hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-2xl">
                            {TYPE_ICONS[goal.type]}
                          </div>
                          <div>
                            <h3 className="font-semibold text-foreground">{goal.title}</h3>
                            {goal.description && (
                              <p className="text-sm text-muted-foreground mt-0.5">{goal.description}</p>
                            )}
                          </div>
                        </div>
                        {goal.deadline && (
                          <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                            formatDeadline(goal.deadline) === 'Dépassé'
                              ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
                              : 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'
                          }`}>
                            {formatDeadline(goal.deadline)}
                          </span>
                        )}
                      </div>

                      {/* Progress bar */}
                      <div className="mb-3">
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-muted-foreground">
                            {formatAmount(goal.currentAmount, false)} / {formatAmount(goal.targetAmount, false)}
                          </span>
                          <span className="font-medium text-blue-600 dark:text-blue-400">{goal.progress}%</span>
                        </div>
                        <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              goal.progress >= 100 ? 'bg-green-500 dark:bg-green-400' : 'bg-blue-500 dark:bg-blue-400'
                            }`}
                            style={{ width: `${Math.min(goal.progress, 100)}%` }}
                          />
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openProgressModal(goal)}
                          className="flex-1 py-2 text-sm font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-950/70 transition-colors"
                        >
                          Mettre à jour
                        </button>
                        <button
                          onClick={() => handleMarkCompleted(goal)}
                          className="p-2 text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-950/30 rounded-lg transition-colors"
                          title="Marquer comme terminé"
                        >
                          ✅
                        </button>
                        <button
                          onClick={() => openEditModal(goal)}
                          className="p-2 text-muted-foreground hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg transition-colors"
                          title="Modifier"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => handleDeleteGoal(goal)}
                          className="p-2 text-muted-foreground hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
                          title="Supprimer"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Completed Goals Section */}
              {completedGoals.length > 0 && (
                <div className="mt-8">
                  <button
                    onClick={() => setShowCompleted(!showCompleted)}
                    className="flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-gray-900 mb-3"
                  >
                    <svg
                      className={`w-4 h-4 transition-transform ${showCompleted ? 'rotate-90' : ''}`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                    Objectifs terminés ({completedGoals.length})
                  </button>

                  {showCompleted && (
                    <div className="grid gap-3">
                      {completedGoals.map((goal) => (
                        <div
                          key={goal.id}
                          className="bg-green-50 rounded-xl p-4 border border-green-200"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className="text-2xl">🏆</span>
                              <div>
                                <h3 className="font-medium text-gray-900">{goal.title}</h3>
                                <p className="text-sm text-green-600">
                                  {formatAmount(goal.targetAmount, false)} atteint
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => handleDeleteGoal(goal)}
                              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {(showAddModal || editingGoal) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              {editingGoal ? 'Modifier l\'objectif' : 'Nouvel objectif'}
            </h2>

            {/* Type selector (only for new goals) */}
            {!editingGoal && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
                <div className="grid grid-cols-2 gap-2">
                  {GOAL_TYPES.map((type) => (
                    <button
                      key={type.value}
                      onClick={() => setFormType(type.value)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        formType === type.value
                          ? 'border-blue-500 bg-blue-50 text-blue-900'
                          : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <span className="text-xl">{type.icon}</span>
                      <p className="font-medium text-sm mt-1 text-gray-900">{type.label}</p>
                      <p className="text-xs text-gray-500">{type.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Title */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Titre</label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex: Économiser pour les vacances"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 placeholder:text-gray-400"
              />
            </div>

            {/* Target amount */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Montant cible ({settings.currency})
              </label>
              <input
                type="number"
                value={formTargetAmount}
                onChange={(e) => setFormTargetAmount(e.target.value)}
                placeholder="Ex: 1500"
                min="0"
                step="0.01"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 placeholder:text-gray-400"
              />
            </div>

            {/* Deadline */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date limite (optionnel)
              </label>
              <input
                type="date"
                value={formDeadline}
                onChange={(e) => setFormDeadline(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
            </div>

            {/* Description */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description (optionnel)
              </label>
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Notes ou détails..."
                rows={2}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none text-gray-900 placeholder:text-gray-400"
              />
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingGoal(null);
                  resetForm();
                }}
                className="flex-1 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={editingGoal ? handleEditGoal : handleAddGoal}
                className="flex-1 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
              >
                {editingGoal ? 'Modifier' : 'Créer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Progress Modal */}
      {progressGoal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              Mettre à jour la progression
            </h2>
            <p className="text-sm text-gray-500 mb-4">{progressGoal.title}</p>

            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Montant actuel ({settings.currency})
              </label>
              <input
                type="number"
                value={progressAmount}
                onChange={(e) => setProgressAmount(e.target.value)}
                min="0"
                step="0.01"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
              />
              <p className="text-xs text-gray-400 mt-1">
                Objectif : {formatAmount(progressGoal.targetAmount, false)}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setProgressGoal(null);
                  setProgressAmount('');
                }}
                className="flex-1 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleUpdateProgress}
                className="flex-1 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={hideToast} />
      )}
    </AppLayout>
  );
}
