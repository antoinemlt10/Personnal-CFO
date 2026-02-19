/**
 * Utilitaire de conversion de devises avec cache
 * Utilise l'API exchangerate-api.com (gratuite)
 */

interface ExchangeRateResponse {
  base: string;
  rates: Record<string, number>;
}

interface ExchangeRateCache {
  rates: Record<string, number>;
  base: string;
  timestamp: number;
}

// Cache en mémoire avec TTL de 1 heure
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 heure
let ratesCache: ExchangeRateCache | null = null;

// Devises supportées
export const SUPPORTED_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'JPY', 'AUD'] as const;
export type Currency = typeof SUPPORTED_CURRENCIES[number];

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

/**
 * Récupère les taux de change depuis l'API (avec cache)
 */
async function fetchExchangeRates(): Promise<Record<string, number> | null> {
  // Vérifier le cache
  const now = Date.now();
  if (ratesCache && (now - ratesCache.timestamp) < CACHE_TTL_MS) {
    console.log('[Currency] Using cached exchange rates');
    return ratesCache.rates;
  }

  try {
    console.log('[Currency] Fetching fresh exchange rates from API...');

    // API gratuite exchangerate-api.com (1500 requêtes/mois en gratuit)
    const response = await fetch('https://api.exchangerate-api.com/v4/latest/EUR');

    if (!response.ok) {
      throw new Error(`API returned status ${response.status}`);
    }

    const data = await response.json() as ExchangeRateResponse;

    // Mettre en cache
    ratesCache = {
      rates: data.rates,
      base: data.base,
      timestamp: now,
    };

    console.log('[Currency] Exchange rates cached successfully');
    return data.rates;
  } catch (error) {
    console.error('[Currency] Failed to fetch exchange rates:', error);

    // Si on a un cache expiré, l'utiliser quand même en fallback
    if (ratesCache) {
      console.log('[Currency] Using expired cache as fallback');
      return ratesCache.rates;
    }

    return null;
  }
}

/**
 * Convertit un montant d'une devise vers une autre
 * @param amount - Montant à convertir
 * @param fromCurrency - Devise d'origine
 * @param toCurrency - Devise cible
 * @returns Montant converti (arrondi à 2 décimales) ou montant original si erreur
 */
export async function convertAmount(
  amount: number,
  fromCurrency: string,
  toCurrency: string
): Promise<number> {
  // Pas de conversion nécessaire
  if (fromCurrency === toCurrency) {
    return amount;
  }

  const rates = await fetchExchangeRates();

  if (!rates) {
    console.warn('[Currency] No rates available, returning original amount');
    return amount;
  }

  try {
    // Les taux sont basés sur EUR
    // Pour convertir de X vers Y : amount * (rate_Y / rate_X)
    const fromRate = fromCurrency === 'EUR' ? 1 : rates[fromCurrency];
    const toRate = toCurrency === 'EUR' ? 1 : rates[toCurrency];

    if (!fromRate || !toRate) {
      console.warn(`[Currency] Missing rate for ${fromCurrency} or ${toCurrency}`);
      return amount;
    }

    // Convertir d'abord en EUR, puis dans la devise cible
    const amountInEur = amount / fromRate;
    const convertedAmount = amountInEur * toRate;

    // Arrondir à 2 décimales
    return Math.round(convertedAmount * 100) / 100;
  } catch (error) {
    console.error('[Currency] Conversion error:', error);
    return amount;
  }
}

/**
 * Convertit un tableau de transactions vers une devise cible
 */
export async function convertTransactions<T extends { amount: number; originalCurrency?: string }>(
  transactions: T[],
  targetCurrency: string
): Promise<T[]> {
  // Récupérer les taux une seule fois
  const rates = await fetchExchangeRates();

  if (!rates) {
    return transactions;
  }

  return transactions.map((tx) => {
    const fromCurrency = tx.originalCurrency || 'EUR';

    if (fromCurrency === targetCurrency) {
      return tx;
    }

    const fromRate = fromCurrency === 'EUR' ? 1 : rates[fromCurrency];
    const toRate = targetCurrency === 'EUR' ? 1 : rates[targetCurrency];

    if (!fromRate || !toRate) {
      return tx;
    }

    const amountInEur = tx.amount / fromRate;
    const convertedAmount = Math.round(amountInEur * toRate * 100) / 100;

    return {
      ...tx,
      amount: convertedAmount,
    };
  });
}

/**
 * Récupère le taux de change actuel entre deux devises
 */
export async function getExchangeRate(
  fromCurrency: string,
  toCurrency: string
): Promise<number | null> {
  if (fromCurrency === toCurrency) {
    return 1;
  }

  const rates = await fetchExchangeRates();

  if (!rates) {
    return null;
  }

  const fromRate = fromCurrency === 'EUR' ? 1 : rates[fromCurrency];
  const toRate = toCurrency === 'EUR' ? 1 : rates[toCurrency];

  if (!fromRate || !toRate) {
    return null;
  }

  return toRate / fromRate;
}

/**
 * Force le rafraîchissement du cache
 */
export function clearRatesCache(): void {
  ratesCache = null;
  console.log('[Currency] Cache cleared');
}

/**
 * Retourne les informations du cache actuel (pour debug)
 */
export function getCacheInfo(): { cached: boolean; age?: number; expiresIn?: number } {
  if (!ratesCache) {
    return { cached: false };
  }

  const now = Date.now();
  const age = now - ratesCache.timestamp;
  const expiresIn = CACHE_TTL_MS - age;

  return {
    cached: true,
    age: Math.round(age / 1000), // en secondes
    expiresIn: Math.max(0, Math.round(expiresIn / 1000)), // en secondes
  };
}
