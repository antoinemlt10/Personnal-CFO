'use client';

import { useState, useEffect, useCallback } from 'react';
import { AppLayout } from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { Toast, useToast } from '@/components/Toast';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  transactionCount: number;
}

// Icônes disponibles pour les catégories
const AVAILABLE_ICONS = ['🏠', '🛒', '🍽️', '🚗', '📺', '💊', '🎮', '📦', '✈️', '👕', '💼', '🎓', '💰', '🎁', '🐕', '⚡'];

// Couleurs disponibles
const AVAILABLE_COLORS = [
  '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6',
  '#EC4899', '#06B6D4', '#84CC16', '#F97316', '#6366F1',
];

export default function CategoriesPage() {
  const { user } = useAuth();
  const { formatAmount } = useSettings();
  const { toast, showToast, hideToast } = useToast();
  const userId = user?.id || DEMO_USER_ID;

  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showMergeModal, setShowMergeModal] = useState(false);

  // Form state
  const [formName, setFormName] = useState('');
  const [formIcon, setFormIcon] = useState('📦');
  const [formColor, setFormColor] = useState('#3B82F6');

  // Merge state
  const [mergeSource, setMergeSource] = useState<string[]>([]);
  const [mergeTarget, setMergeTarget] = useState('');

  const fetchCategories = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/categories?userId=${userId}`);
      if (response.ok) {
        const data = await response.json();
        setCategories(data.categories || []);
      }
    } catch (error) {
      console.error('Erreur fetch categories:', error);
      showToast('Erreur lors du chargement des catégories', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [userId, showToast]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleAddCategory = async () => {
    if (!formName.trim()) {
      showToast('Le nom est requis', 'error');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          name: formName,
          icon: formIcon,
          color: formColor,
        }),
      });

      if (response.ok) {
        showToast('Catégorie créée', 'success');
        setShowAddModal(false);
        resetForm();
        fetchCategories();
      } else {
        const data = await response.json();
        showToast(data.error || 'Erreur lors de la création', 'error');
      }
    } catch (error) {
      showToast('Erreur lors de la création', 'error');
    }
  };

  const handleEditCategory = async () => {
    if (!editingCategory) return;

    try {
      const response = await fetch(`${API_URL}/api/categories/${editingCategory.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          icon: formIcon,
          color: formColor,
        }),
      });

      if (response.ok) {
        showToast('Catégorie modifiée', 'success');
        setEditingCategory(null);
        resetForm();
        fetchCategories();
      } else {
        const data = await response.json();
        showToast(data.error || 'Erreur lors de la modification', 'error');
      }
    } catch (error) {
      showToast('Erreur lors de la modification', 'error');
    }
  };

  const handleDeleteCategory = async (category: Category) => {
    if (category.isDefault) {
      showToast('Impossible de supprimer une catégorie système', 'error');
      return;
    }

    if (!confirm(`Supprimer "${category.name}" ? Les transactions seront déplacées vers "autres".`)) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/categories/${category.id}?fallback=autres`, {
        method: 'DELETE',
      });

      if (response.ok) {
        showToast('Catégorie supprimée', 'success');
        fetchCategories();
      } else {
        const data = await response.json();
        showToast(data.error || 'Erreur lors de la suppression', 'error');
      }
    } catch (error) {
      showToast('Erreur lors de la suppression', 'error');
    }
  };

  const handleMergeCategories = async () => {
    if (mergeSource.length === 0 || !mergeTarget) {
      showToast('Sélectionnez des catégories à fusionner', 'error');
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/categories/merge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          sourceCategories: mergeSource,
          targetCategory: mergeTarget,
        }),
      });

      if (response.ok) {
        showToast('Catégories fusionnées', 'success');
        setShowMergeModal(false);
        setMergeSource([]);
        setMergeTarget('');
        fetchCategories();
      } else {
        const data = await response.json();
        showToast(data.error || 'Erreur lors de la fusion', 'error');
      }
    } catch (error) {
      showToast('Erreur lors de la fusion', 'error');
    }
  };

  const openEditModal = (category: Category) => {
    setEditingCategory(category);
    setFormName(category.name);
    setFormIcon(category.icon);
    setFormColor(category.color);
  };

  const resetForm = () => {
    setFormName('');
    setFormIcon('📦');
    setFormColor('#3B82F6');
  };

  const toggleMergeSource = (categoryName: string) => {
    setMergeSource((prev) =>
      prev.includes(categoryName)
        ? prev.filter((c) => c !== categoryName)
        : [...prev, categoryName]
    );
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-background p-4 sm:p-6">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Catégories</h1>
              <p className="text-sm text-muted-foreground">Gère tes catégories de dépenses</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowMergeModal(true)}
                className="px-4 py-2 text-sm font-medium text-foreground bg-card border border-border rounded-lg hover:bg-accent transition-colors"
              >
                Fusionner
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 dark:bg-blue-500 rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
              >
                + Nouvelle
              </button>
            </div>
          </div>

          {/* Loading */}
          {isLoading && (
            <div className="flex justify-center py-12">
              <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
            </div>
          )}

          {/* Categories Grid */}
          {!isLoading && (
            <div className="grid gap-3">
              {categories.map((category) => (
                <div
                  key={category.id}
                  className="bg-card rounded-xl p-4 border border-border hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
                        style={{ backgroundColor: `${category.color}20` }}
                      >
                        {category.icon}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground capitalize">
                            {category.name}
                          </span>
                          {category.isDefault && (
                            <span className="px-2 py-0.5 text-xs font-medium text-muted-foreground bg-secondary rounded-full">
                              Système
                            </span>
                          )}
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {category.transactionCount} transaction{category.transactionCount !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: category.color }}
                      />
                      <button
                        onClick={() => openEditModal(category)}
                        className="p-2 text-muted-foreground hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 rounded-lg transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                      </button>
                      {!category.isDefault && (
                        <button
                          onClick={() => handleDeleteCategory(category)}
                          className="p-2 text-muted-foreground hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty state */}
          {!isLoading && categories.length === 0 && (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                📂
              </div>
              <p className="text-gray-500">Aucune catégorie trouvée</p>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {(showAddModal || editingCategory) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              {editingCategory ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
            </h2>

            {/* Name input */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Nom
              </label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Vacances"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Icon selector */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Icône
              </label>
              <div className="flex flex-wrap gap-2">
                {AVAILABLE_ICONS.map((icon) => (
                  <button
                    key={icon}
                    onClick={() => setFormIcon(icon)}
                    className={`w-10 h-10 rounded-lg flex items-center justify-center text-xl transition-all ${
                      formIcon === icon
                        ? 'bg-blue-100 ring-2 ring-blue-500'
                        : 'bg-gray-100 hover:bg-gray-200'
                    }`}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </div>

            {/* Color selector */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Couleur
              </label>
              <div className="flex flex-wrap gap-2">
                {AVAILABLE_COLORS.map((color) => (
                  <button
                    key={color}
                    onClick={() => setFormColor(color)}
                    className={`w-8 h-8 rounded-full transition-all ${
                      formColor === color ? 'ring-2 ring-offset-2 ring-blue-500' : ''
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            {/* Preview */}
            <div className="mb-6 p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-2">Aperçu</p>
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
                  style={{ backgroundColor: `${formColor}20` }}
                >
                  {formIcon}
                </div>
                <span className="font-medium text-gray-900 capitalize">
                  {formName || 'Nom de la catégorie'}
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingCategory(null);
                  resetForm();
                }}
                className="flex-1 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={editingCategory ? handleEditCategory : handleAddCategory}
                className="flex-1 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
              >
                {editingCategory ? 'Modifier' : 'Créer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Merge Modal */}
      {showMergeModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              Fusionner des catégories
            </h2>
            <p className="text-sm text-gray-500 mb-4">
              Sélectionne les catégories à fusionner et la catégorie de destination.
            </p>

            {/* Source categories */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Catégories à fusionner
              </label>
              <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-lg">
                {categories.filter(c => !c.isDefault).map((category) => (
                  <label
                    key={category.id}
                    className="flex items-center gap-3 p-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                  >
                    <input
                      type="checkbox"
                      checked={mergeSource.includes(category.name)}
                      onChange={() => toggleMergeSource(category.name)}
                      className="w-4 h-4 text-blue-600 rounded"
                    />
                    <span>{category.icon}</span>
                    <span className="capitalize">{category.name}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Target category */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Fusionner vers
              </label>
              <input
                type="text"
                value={mergeTarget}
                onChange={(e) => setMergeTarget(e.target.value)}
                placeholder="Nom de la catégorie cible"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-400 mt-1">
                Les transactions seront déplacées vers cette catégorie.
              </p>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowMergeModal(false);
                  setMergeSource([]);
                  setMergeTarget('');
                }}
                className="flex-1 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleMergeCategories}
                disabled={mergeSource.length === 0 || !mergeTarget}
                className="flex-1 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                Fusionner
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
