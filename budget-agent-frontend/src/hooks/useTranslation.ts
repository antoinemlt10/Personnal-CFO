'use client';

import { useMemo } from 'react';
import { useSettings } from '@/context/SettingsContext';
import { getTranslations, Translations, Language } from '@/lib/translations';

export function useTranslation() {
  const { settings } = useSettings();

  const t = useMemo<Translations>(() => {
    return getTranslations(settings.language as Language);
  }, [settings.language]);

  return { t, language: settings.language };
}
