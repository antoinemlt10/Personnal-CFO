'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useAuth } from './AuthContext';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

// Types de devises supportées
export type Currency = 'EUR' | 'USD' | 'GBP' | 'CHF' | 'CAD' | 'JPY' | 'AUD';

// Symboles des devises
export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
  CHF: 'CHF',
  CAD: 'CA$',
  JPY: '¥',
  AUD: 'A$',
};

// Noms complets des devises
export const CURRENCY_NAMES: Record<Currency, string> = {
  EUR: 'Euro',
  USD: 'Dollar américain',
  GBP: 'Livre sterling',
  CHF: 'Franc suisse',
  CAD: 'Dollar canadien',
  JPY: 'Yen japonais',
  AUD: 'Dollar australien',
};

// Types de langues supportées
export type Language = 'fr' | 'en' | 'es' | 'de' | 'it' | 'pt' | 'zh' | 'ja' | 'ko' | 'ar';

// Noms des langues (dans leur propre langue)
export const LANGUAGE_NAMES: Record<Language, string> = {
  fr: 'Français',
  en: 'English',
  es: 'Español',
  de: 'Deutsch',
  it: 'Italiano',
  pt: 'Português',
  zh: '中文',
  ja: '日本語',
  ko: '한국어',
  ar: 'العربية',
};

// Drapeaux des langues
export const LANGUAGE_FLAGS: Record<Language, string> = {
  fr: '🇫🇷',
  en: '🇬🇧',
  es: '🇪🇸',
  de: '🇩🇪',
  it: '🇮🇹',
  pt: '🇵🇹',
  zh: '🇨🇳',
  ja: '🇯🇵',
  ko: '🇰🇷',
  ar: '🇸🇦',
};

interface Settings {
  currency: Currency;
  language: Language;
  displayName: string | null;
  email: string;
}

interface SettingsContextType {
  settings: Settings;
  isLoading: boolean;
  updateCurrency: (currency: Currency) => Promise<boolean>;
  updateLanguage: (language: Language) => Promise<boolean>;
  updateDisplayName: (name: string) => Promise<boolean>;
  refreshSettings: () => Promise<void>;
  formatAmount: (amount: number, showDecimals?: boolean) => string;
}

const defaultSettings: Settings = {
  currency: 'EUR',
  language: 'fr',
  displayName: null,
  email: '',
};

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [isLoading, setIsLoading] = useState(true);
  const { user } = useAuth();

  const userId = user?.id || DEMO_USER_ID;

  // Charge les paramètres au démarrage
  useEffect(() => {
    refreshSettings();
  }, [userId]);

  const refreshSettings = async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`${API_URL}/api/user/settings?userId=${userId}`);
      const data = await res.json();

      if (data.settings) {
        setSettings({
          currency: data.settings.currency || 'EUR',
          language: data.settings.language || 'fr',
          displayName: data.settings.displayName,
          email: data.settings.email || '',
        });
      }
    } catch (error) {
      console.error('Erreur chargement settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const updateCurrency = async (currency: Currency): Promise<boolean> => {
    try {
      const res = await fetch(`${API_URL}/api/user/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, currency }),
      });

      const data = await res.json();

      if (data.success) {
        setSettings((prev) => ({ ...prev, currency }));
        return true;
      }
      return false;
    } catch (error) {
      console.error('Erreur mise à jour devise:', error);
      return false;
    }
  };

  const updateLanguage = async (language: Language): Promise<boolean> => {
    try {
      const res = await fetch(`${API_URL}/api/user/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, language }),
      });

      const data = await res.json();

      if (data.success) {
        setSettings((prev) => ({ ...prev, language }));
        return true;
      }
      return false;
    } catch (error) {
      console.error('Erreur mise à jour langue:', error);
      return false;
    }
  };

  const updateDisplayName = async (displayName: string): Promise<boolean> => {
    try {
      const res = await fetch(`${API_URL}/api/user/settings`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, displayName }),
      });

      const data = await res.json();

      if (data.success) {
        setSettings((prev) => ({ ...prev, displayName: displayName || null }));
        return true;
      }
      return false;
    } catch (error) {
      console.error('Erreur mise à jour displayName:', error);
      return false;
    }
  };

  // Fonction de formatage des montants avec la devise
  const formatAmount = (amount: number, showDecimals = true): string => {
    const symbol = CURRENCY_SYMBOLS[settings.currency];
    const options: Intl.NumberFormatOptions = {
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0,
    };

    // Locale selon la devise
    const locale = settings.currency === 'EUR' ? 'fr-FR' : 'en-US';
    const formatted = Math.abs(amount).toLocaleString(locale, options);

    // Position du symbole selon la devise
    if (settings.currency === 'EUR') {
      return `${formatted} ${symbol}`;
    } else {
      return `${symbol}${formatted}`;
    }
  };

  return (
    <SettingsContext.Provider
      value={{
        settings,
        isLoading,
        updateCurrency,
        updateLanguage,
        updateDisplayName,
        refreshSettings,
        formatAmount,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}
