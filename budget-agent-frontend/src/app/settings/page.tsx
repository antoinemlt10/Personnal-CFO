'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useSettings, Currency, Language, CURRENCY_NAMES, CURRENCY_SYMBOLS, LANGUAGE_NAMES, LANGUAGE_FLAGS } from '@/context/SettingsContext';
import { AppLayout } from '@/components/AppLayout';
import { useTranslation } from '@/hooks/useTranslation';

const CURRENCIES: Currency[] = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'JPY', 'AUD'];
const LANGUAGES: Language[] = ['fr', 'en', 'es', 'de', 'it', 'pt', 'zh', 'ja', 'ko', 'ar'];

export default function SettingsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { settings, isLoading: settingsLoading, updateCurrency, updateLanguage, updateDisplayName } = useSettings();
  const { t } = useTranslation();
  const router = useRouter();

  const [currency, setCurrency] = useState<Currency>('EUR');
  const [language, setLanguage] = useState<Language>('fr');
  const [displayName, setDisplayName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Charge les valeurs initiales
  useEffect(() => {
    if (!settingsLoading) {
      setCurrency(settings.currency);
      setLanguage(settings.language);
      setDisplayName(settings.displayName || '');
    }
  }, [settings, settingsLoading]);

  const handleSaveCurrency = async () => {
    setIsSaving(true);
    setMessage(null);

    const success = await updateCurrency(currency);

    if (success) {
      setMessage({ type: 'success', text: t.settings.languageUpdated.replace('Langue', t.settings.currency) });
    } else {
      setMessage({ type: 'error', text: t.errors.saveFailed });
    }

    setIsSaving(false);
  };

  const handleSaveLanguage = async () => {
    setIsSaving(true);
    setMessage(null);

    const success = await updateLanguage(language);

    if (success) {
      setMessage({ type: 'success', text: t.settings.languageUpdated });
    } else {
      setMessage({ type: 'error', text: t.errors.saveFailed });
    }

    setIsSaving(false);
  };

  const handleSaveProfile = async () => {
    setIsSaving(true);
    setMessage(null);

    const success = await updateDisplayName(displayName);

    if (success) {
      setMessage({ type: 'success', text: t.common.success });
    } else {
      setMessage({ type: 'error', text: t.errors.saveFailed });
    }

    setIsSaving(false);
  };

  const isLoading = authLoading || settingsLoading;

  if (isLoading) {
    return (
      <AppLayout>
        <div className="min-h-full flex items-center justify-center bg-gray-50">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="bg-background min-h-full">
        {/* Page header */}
        <div className="bg-card border-b border-border px-4 sm:px-6 py-4">
          <div className="max-w-2xl mx-auto">
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              <span>⚙️</span> {t.settings.title}
            </h1>
            <p className="text-sm text-muted-foreground">{t.settings.subtitle}</p>
          </div>
        </div>

        <main className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* Message de feedback */}
          {message && (
            <div
              className={`p-4 rounded-xl text-sm ${
                message.type === 'success'
                  ? 'bg-green-50 text-green-700 border border-green-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {message.text}
            </div>
          )}

          {/* Section Devise */}
          <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                <span className="text-lg">💱</span>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">{t.settings.currency}</h2>
                <p className="text-sm text-muted-foreground">{t.settings.currencyDescription}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="currency" className="block text-sm font-medium text-foreground mb-2">
                  {t.settings.currencyLabel}
                </label>
                <select
                  id="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as Currency)}
                  className="w-full px-4 py-3 border border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent text-foreground bg-background"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {CURRENCY_SYMBOLS[c]} - {CURRENCY_NAMES[c]} ({c})
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t.settings.currencyHint}
                </p>
              </div>

              <button
                onClick={handleSaveCurrency}
                disabled={isSaving || currency === settings.currency}
                className="w-full sm:w-auto px-6 py-2.5 bg-green-600 text-white font-medium rounded-xl hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isSaving ? t.common.saving : t.settings.saveCurrency}
              </button>
            </div>
          </section>

          {/* Section Langue */}
          <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-violet-100 rounded-xl flex items-center justify-center">
                <span className="text-lg">🌍</span>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">{t.settings.language}</h2>
                <p className="text-sm text-muted-foreground">{t.settings.languageDescription}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="language" className="block text-sm font-medium text-foreground mb-2">
                  {t.settings.languageLabel}
                </label>
                <select
                  id="language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                  className="w-full px-4 py-3 border border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-violet-500 dark:focus:ring-violet-400 focus:border-transparent text-foreground bg-background"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {LANGUAGE_FLAGS[lang]} {LANGUAGE_NAMES[lang]}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t.settings.languageHint}
                </p>
              </div>

              <button
                onClick={handleSaveLanguage}
                disabled={isSaving || language === settings.language}
                className="w-full sm:w-auto px-6 py-2.5 bg-violet-600 text-white font-medium rounded-xl hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isSaving ? t.common.saving : t.settings.saveLanguage}
              </button>
            </div>
          </section>

          {/* Section Connexions bancaires */}
          <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
                  <span className="text-lg">🏦</span>
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">{t.settings.bankConnections}</h2>
                  <p className="text-sm text-muted-foreground">{t.settings.bankConnectionsDescription}</p>
                </div>
              </div>
              <button
                onClick={() => router.push('/settings/bank-connection')}
                className="px-4 py-2 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2"
              >
                <span>{t.settings.manage}</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </section>

          {/* Section Profil */}
          <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                <span className="text-lg">👤</span>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">{t.settings.profile}</h2>
                <p className="text-sm text-muted-foreground">{t.settings.profileDescription}</p>
              </div>
            </div>

            <div className="space-y-4">
              {/* Email (lecture seule) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t.settings.email}
                </label>
                <input
                  type="email"
                  value={user?.email || settings.email || 'Demo mode'}
                  disabled
                  className="w-full px-4 py-3 bg-gray-100 border border-gray-200 rounded-xl text-gray-500 cursor-not-allowed"
                />
              </div>

              {/* Nom d'affichage */}
              <div>
                <label htmlFor="displayName" className="block text-sm font-medium text-gray-700 mb-2">
                  {t.settings.displayName}
                </label>
                <input
                  id="displayName"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={50}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 bg-white placeholder-gray-400"
                  placeholder={t.settings.displayNamePlaceholder}
                />
                <p className="mt-2 text-xs text-muted-foreground">
                  {t.settings.displayNameHint}
                </p>
              </div>

              <button
                onClick={handleSaveProfile}
                disabled={isSaving || displayName === (settings.displayName || '')}
                className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isSaving ? t.common.saving : t.settings.saveProfile}
              </button>
            </div>
          </section>

          {/* Section À propos */}
          <section className="bg-card rounded-2xl p-6 shadow-sm border border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
                <span className="text-lg">ℹ️</span>
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">{t.settings.about}</h2>
                <p className="text-sm text-muted-foreground">{t.settings.aboutDescription}</p>
              </div>
            </div>

            <div className="space-y-2 text-sm text-gray-600">
              <p><strong>Mon CFO AI</strong> - {t.settings.version} 1.0.0</p>
              <p className="text-gray-400 text-xs mt-4">
                {t.settings.poweredBy}
              </p>
            </div>
          </section>
        </main>
      </div>
    </AppLayout>
  );
}
