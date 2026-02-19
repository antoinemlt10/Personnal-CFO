'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/hooks/useTranslation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

const CATEGORIES = [
  { id: 'restaurants', name: 'Restaurants', icon: '🍽️' },
  { id: 'courses', name: 'Courses', icon: '🛒' },
  { id: 'transport', name: 'Transport', icon: '🚗' },
  { id: 'loisirs', name: 'Loisirs', icon: '🎮' },
  { id: 'abonnements', name: 'Abonnements', icon: '📱' },
  { id: 'shopping', name: 'Shopping', icon: '🛍️' },
  { id: 'sante', name: 'Santé', icon: '🏥' },
  { id: 'autres', name: 'Autres', icon: '📦' },
];

export default function BudgetCreatePage() {
  const { user } = useAuth();
  const { formatAmount, settings } = useSettings();
  const { t, language } = useTranslation();
  const router = useRouter();
  const userId = user?.id || DEMO_USER_ID;

  const [selectedCategory, setSelectedCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedCategory || !amount || parseFloat(amount) <= 0) {
      alert(language === 'en' ? 'Please fill all fields' : 'Veuillez remplir tous les champs');
      return;
    }

    try {
      setIsSubmitting(true);
      // TODO: Replace with real API call
      // const res = await fetch(`${API_URL}/api/budget`, {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify({
      //     userId,
      //     category: selectedCategory,
      //     amountMonthly: parseFloat(amount),
      //   }),
      // });

      // Simulate API call
      await new Promise((resolve) => setTimeout(resolve, 1000));

      alert(language === 'en' ? '✅ Budget created!' : '✅ Budget créé !');
      router.push('/budget');
    } catch (error) {
      console.error('Erreur création budget:', error);
      alert(language === 'en' ? 'Failed to create budget' : 'Erreur lors de la création');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-background p-4 sm:p-6 lg:p-8">
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-foreground mb-2">
              ➕ {language === 'en' ? 'Create Budget' : 'Nouveau budget'}
            </h1>
            <p className="text-muted-foreground">
              {language === 'en'
                ? 'Set a monthly budget limit for a spending category'
                : 'Définis une limite budgétaire mensuelle pour une catégorie de dépenses'}
            </p>
          </div>

          {/* Form */}
          <div className="bg-card rounded-xl p-6 border border-border">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Category Selection */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-3">
                  {language === 'en' ? 'Category' : 'Catégorie'}
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`
                        p-4 rounded-xl border-2 transition-all
                        ${
                          selectedCategory === cat.id
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50'
                            : 'border-border hover:border-accent bg-card'
                        }
                      `}
                    >
                      <div className="text-2xl mb-2">{cat.icon}</div>
                      <div className="text-sm font-medium text-foreground">{cat.name}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount Input */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  {language === 'en' ? 'Monthly Budget Amount' : 'Montant mensuel'}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder={language === 'en' ? '0.00' : '0,00'}
                    step="0.01"
                    min="0"
                    className="w-full px-4 py-3 border border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent text-foreground bg-background placeholder:text-muted-foreground"
                    required
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground">
                    {settings.currency}
                  </span>
                </div>
                {amount && parseFloat(amount) > 0 && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {language === 'en'
                      ? `Budget: ${formatAmount(parseFloat(amount), false)} per month`
                      : `Budget : ${formatAmount(parseFloat(amount), false)} par mois`}
                  </p>
                )}
              </div>

              {/* Submit Button */}
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => router.back()}
                  className="flex-1 px-6 py-3 border border-border rounded-xl text-foreground hover:bg-accent transition-colors"
                >
                  {language === 'en' ? 'Cancel' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedCategory || !amount}
                  className="flex-1 px-6 py-3 bg-blue-600 dark:bg-blue-500 text-white rounded-xl hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting
                    ? language === 'en'
                      ? 'Creating...'
                      : 'Création...'
                    : language === 'en'
                    ? 'Create Budget'
                    : 'Créer le budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
