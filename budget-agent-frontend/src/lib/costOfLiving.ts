// ==========================================
// COST OF LIVING PROFILES & CALCULATIONS
// ==========================================

/**
 * Profile types for cost of living zones (France-specific, legacy)
 */
export type CostOfLivingProfileId =
  | 'paris_idf'
  | 'grande_metropole'
  | 'grande_ville'
  | 'ville_moyenne'
  | 'rural';

// ==========================================
// INTERNATIONAL COST OF LIVING SYSTEM
// ==========================================

/**
 * Supported countries
 */
export type SupportedCountry =
  | 'france'
  | 'spain'
  | 'portugal'
  | 'germany'
  | 'uk'
  | 'usa'
  | 'canada'
  | 'switzerland'
  | 'belgium'
  | 'netherlands';

/**
 * Country metadata
 */
export interface CountryInfo {
  id: SupportedCountry;
  label: string;
  labelEn: string;
  flag: string;
  currency: string;
  currencySymbol: string;
}

/**
 * City with cost of living index
 */
export interface CityInfo {
  id: string;
  name: string;
  /** Cost of living index (1.0 = global average) */
  costIndex: number;
  /** Category-specific adjustments */
  categoryMultipliers: {
    loyer: number;
    courses: number;
    transport: number;
    restaurants: number;
    loisirs: number;
    abonnements: number;
    epargne: number;
    autres: number;
  };
}

/**
 * All supported countries with metadata
 */
export const COUNTRIES: Record<SupportedCountry, CountryInfo> = {
  france: {
    id: 'france',
    label: 'France',
    labelEn: 'France',
    flag: '🇫🇷',
    currency: 'EUR',
    currencySymbol: '€',
  },
  spain: {
    id: 'spain',
    label: 'Espagne',
    labelEn: 'Spain',
    flag: '🇪🇸',
    currency: 'EUR',
    currencySymbol: '€',
  },
  portugal: {
    id: 'portugal',
    label: 'Portugal',
    labelEn: 'Portugal',
    flag: '🇵🇹',
    currency: 'EUR',
    currencySymbol: '€',
  },
  germany: {
    id: 'germany',
    label: 'Allemagne',
    labelEn: 'Germany',
    flag: '🇩🇪',
    currency: 'EUR',
    currencySymbol: '€',
  },
  uk: {
    id: 'uk',
    label: 'Royaume-Uni',
    labelEn: 'United Kingdom',
    flag: '🇬🇧',
    currency: 'GBP',
    currencySymbol: '£',
  },
  usa: {
    id: 'usa',
    label: 'États-Unis',
    labelEn: 'United States',
    flag: '🇺🇸',
    currency: 'USD',
    currencySymbol: '$',
  },
  canada: {
    id: 'canada',
    label: 'Canada',
    labelEn: 'Canada',
    flag: '🇨🇦',
    currency: 'CAD',
    currencySymbol: 'CA$',
  },
  switzerland: {
    id: 'switzerland',
    label: 'Suisse',
    labelEn: 'Switzerland',
    flag: '🇨🇭',
    currency: 'CHF',
    currencySymbol: 'CHF',
  },
  belgium: {
    id: 'belgium',
    label: 'Belgique',
    labelEn: 'Belgium',
    flag: '🇧🇪',
    currency: 'EUR',
    currencySymbol: '€',
  },
  netherlands: {
    id: 'netherlands',
    label: 'Pays-Bas',
    labelEn: 'Netherlands',
    flag: '🇳🇱',
    currency: 'EUR',
    currencySymbol: '€',
  },
};

/**
 * Cities by country with cost of living indices
 * Indices are relative to a global average (1.0 = world average, based on Numbeo-style data)
 */
export const CITIES_BY_COUNTRY: Record<SupportedCountry, CityInfo[]> = {
  france: [
    { id: 'paris', name: 'Paris', costIndex: 1.30, categoryMultipliers: { loyer: 1.50, courses: 1.15, transport: 1.10, restaurants: 1.35, loisirs: 1.25, abonnements: 1.0, epargne: 1.0, autres: 1.15 } },
    { id: 'lyon', name: 'Lyon', costIndex: 1.10, categoryMultipliers: { loyer: 1.20, courses: 1.05, transport: 1.05, restaurants: 1.15, loisirs: 1.10, abonnements: 1.0, epargne: 1.0, autres: 1.05 } },
    { id: 'marseille', name: 'Marseille', costIndex: 1.00, categoryMultipliers: { loyer: 1.00, courses: 1.00, transport: 1.00, restaurants: 1.00, loisirs: 1.00, abonnements: 1.0, epargne: 1.0, autres: 1.00 } },
    { id: 'toulouse', name: 'Toulouse', costIndex: 0.95, categoryMultipliers: { loyer: 0.95, courses: 0.98, transport: 0.95, restaurants: 0.95, loisirs: 0.95, abonnements: 1.0, epargne: 1.0, autres: 0.95 } },
    { id: 'nice', name: 'Nice', costIndex: 1.15, categoryMultipliers: { loyer: 1.25, courses: 1.08, transport: 1.00, restaurants: 1.20, loisirs: 1.15, abonnements: 1.0, epargne: 1.0, autres: 1.10 } },
    { id: 'bordeaux', name: 'Bordeaux', costIndex: 1.05, categoryMultipliers: { loyer: 1.10, courses: 1.02, transport: 1.00, restaurants: 1.10, loisirs: 1.05, abonnements: 1.0, epargne: 1.0, autres: 1.02 } },
    { id: 'nantes', name: 'Nantes', costIndex: 0.95, categoryMultipliers: { loyer: 0.95, courses: 0.98, transport: 0.95, restaurants: 0.95, loisirs: 0.95, abonnements: 1.0, epargne: 1.0, autres: 0.95 } },
    { id: 'lille', name: 'Lille', costIndex: 0.92, categoryMultipliers: { loyer: 0.90, courses: 0.95, transport: 0.90, restaurants: 0.90, loisirs: 0.90, abonnements: 1.0, epargne: 1.0, autres: 0.92 } },
  ],
  spain: [
    { id: 'madrid', name: 'Madrid', costIndex: 0.85, categoryMultipliers: { loyer: 0.90, courses: 0.80, transport: 0.75, restaurants: 0.80, loisirs: 0.85, abonnements: 0.95, epargne: 1.0, autres: 0.82 } },
    { id: 'barcelona', name: 'Barcelona', costIndex: 0.88, categoryMultipliers: { loyer: 0.95, courses: 0.82, transport: 0.75, restaurants: 0.85, loisirs: 0.90, abonnements: 0.95, epargne: 1.0, autres: 0.85 } },
    { id: 'valencia', name: 'Valencia', costIndex: 0.70, categoryMultipliers: { loyer: 0.70, courses: 0.75, transport: 0.70, restaurants: 0.70, loisirs: 0.75, abonnements: 0.95, epargne: 1.0, autres: 0.72 } },
    { id: 'sevilla', name: 'Sevilla', costIndex: 0.68, categoryMultipliers: { loyer: 0.65, courses: 0.72, transport: 0.65, restaurants: 0.68, loisirs: 0.70, abonnements: 0.95, epargne: 1.0, autres: 0.70 } },
    { id: 'malaga', name: 'Málaga', costIndex: 0.72, categoryMultipliers: { loyer: 0.72, courses: 0.73, transport: 0.68, restaurants: 0.72, loisirs: 0.75, abonnements: 0.95, epargne: 1.0, autres: 0.72 } },
    { id: 'bilbao', name: 'Bilbao', costIndex: 0.78, categoryMultipliers: { loyer: 0.80, courses: 0.78, transport: 0.72, restaurants: 0.78, loisirs: 0.80, abonnements: 0.95, epargne: 1.0, autres: 0.78 } },
  ],
  portugal: [
    { id: 'lisbon', name: 'Lisbonne', costIndex: 0.75, categoryMultipliers: { loyer: 0.80, courses: 0.70, transport: 0.60, restaurants: 0.65, loisirs: 0.75, abonnements: 0.90, epargne: 1.0, autres: 0.72 } },
    { id: 'porto', name: 'Porto', costIndex: 0.68, categoryMultipliers: { loyer: 0.70, courses: 0.65, transport: 0.55, restaurants: 0.60, loisirs: 0.70, abonnements: 0.90, epargne: 1.0, autres: 0.65 } },
    { id: 'faro', name: 'Faro', costIndex: 0.62, categoryMultipliers: { loyer: 0.60, courses: 0.62, transport: 0.55, restaurants: 0.58, loisirs: 0.65, abonnements: 0.90, epargne: 1.0, autres: 0.62 } },
    { id: 'braga', name: 'Braga', costIndex: 0.58, categoryMultipliers: { loyer: 0.55, courses: 0.60, transport: 0.50, restaurants: 0.55, loisirs: 0.60, abonnements: 0.90, epargne: 1.0, autres: 0.58 } },
    { id: 'coimbra', name: 'Coimbra', costIndex: 0.55, categoryMultipliers: { loyer: 0.52, courses: 0.58, transport: 0.48, restaurants: 0.52, loisirs: 0.58, abonnements: 0.90, epargne: 1.0, autres: 0.55 } },
  ],
  germany: [
    { id: 'munich', name: 'Munich', costIndex: 1.25, categoryMultipliers: { loyer: 1.40, courses: 1.10, transport: 1.05, restaurants: 1.20, loisirs: 1.15, abonnements: 1.0, epargne: 1.0, autres: 1.15 } },
    { id: 'frankfurt', name: 'Francfort', costIndex: 1.15, categoryMultipliers: { loyer: 1.25, courses: 1.05, transport: 1.00, restaurants: 1.15, loisirs: 1.10, abonnements: 1.0, epargne: 1.0, autres: 1.10 } },
    { id: 'berlin', name: 'Berlin', costIndex: 1.00, categoryMultipliers: { loyer: 1.05, courses: 0.95, transport: 0.90, restaurants: 0.95, loisirs: 1.00, abonnements: 1.0, epargne: 1.0, autres: 0.98 } },
    { id: 'hamburg', name: 'Hambourg', costIndex: 1.08, categoryMultipliers: { loyer: 1.15, courses: 1.00, transport: 0.95, restaurants: 1.05, loisirs: 1.05, abonnements: 1.0, epargne: 1.0, autres: 1.02 } },
    { id: 'cologne', name: 'Cologne', costIndex: 1.02, categoryMultipliers: { loyer: 1.08, courses: 0.98, transport: 0.92, restaurants: 1.00, loisirs: 1.02, abonnements: 1.0, epargne: 1.0, autres: 1.00 } },
    { id: 'dusseldorf', name: 'Düsseldorf', costIndex: 1.05, categoryMultipliers: { loyer: 1.12, courses: 1.00, transport: 0.95, restaurants: 1.05, loisirs: 1.05, abonnements: 1.0, epargne: 1.0, autres: 1.02 } },
  ],
  uk: [
    { id: 'london', name: 'Londres', costIndex: 1.45, categoryMultipliers: { loyer: 1.70, courses: 1.20, transport: 1.30, restaurants: 1.40, loisirs: 1.35, abonnements: 1.05, epargne: 1.0, autres: 1.25 } },
    { id: 'manchester', name: 'Manchester', costIndex: 1.00, categoryMultipliers: { loyer: 1.00, courses: 1.00, transport: 1.00, restaurants: 1.00, loisirs: 1.00, abonnements: 1.05, epargne: 1.0, autres: 1.00 } },
    { id: 'birmingham', name: 'Birmingham', costIndex: 0.95, categoryMultipliers: { loyer: 0.92, courses: 0.98, transport: 0.95, restaurants: 0.95, loisirs: 0.95, abonnements: 1.05, epargne: 1.0, autres: 0.95 } },
    { id: 'edinburgh', name: 'Édimbourg', costIndex: 1.05, categoryMultipliers: { loyer: 1.08, courses: 1.02, transport: 1.00, restaurants: 1.05, loisirs: 1.05, abonnements: 1.05, epargne: 1.0, autres: 1.02 } },
    { id: 'glasgow', name: 'Glasgow', costIndex: 0.92, categoryMultipliers: { loyer: 0.88, courses: 0.95, transport: 0.92, restaurants: 0.90, loisirs: 0.92, abonnements: 1.05, epargne: 1.0, autres: 0.92 } },
    { id: 'bristol', name: 'Bristol', costIndex: 1.02, categoryMultipliers: { loyer: 1.05, courses: 1.00, transport: 0.98, restaurants: 1.02, loisirs: 1.02, abonnements: 1.05, epargne: 1.0, autres: 1.00 } },
  ],
  usa: [
    { id: 'new_york', name: 'New York', costIndex: 1.60, categoryMultipliers: { loyer: 2.00, courses: 1.30, transport: 1.25, restaurants: 1.50, loisirs: 1.45, abonnements: 1.05, epargne: 1.0, autres: 1.35 } },
    { id: 'san_francisco', name: 'San Francisco', costIndex: 1.55, categoryMultipliers: { loyer: 1.95, courses: 1.25, transport: 1.15, restaurants: 1.45, loisirs: 1.40, abonnements: 1.05, epargne: 1.0, autres: 1.30 } },
    { id: 'los_angeles', name: 'Los Angeles', costIndex: 1.35, categoryMultipliers: { loyer: 1.55, courses: 1.15, transport: 1.20, restaurants: 1.30, loisirs: 1.30, abonnements: 1.05, epargne: 1.0, autres: 1.20 } },
    { id: 'miami', name: 'Miami', costIndex: 1.25, categoryMultipliers: { loyer: 1.40, courses: 1.10, transport: 1.15, restaurants: 1.20, loisirs: 1.25, abonnements: 1.05, epargne: 1.0, autres: 1.15 } },
    { id: 'chicago', name: 'Chicago', costIndex: 1.10, categoryMultipliers: { loyer: 1.20, courses: 1.05, transport: 1.00, restaurants: 1.10, loisirs: 1.10, abonnements: 1.05, epargne: 1.0, autres: 1.05 } },
    { id: 'austin', name: 'Austin', costIndex: 1.05, categoryMultipliers: { loyer: 1.15, courses: 1.00, transport: 1.05, restaurants: 1.05, loisirs: 1.05, abonnements: 1.05, epargne: 1.0, autres: 1.02 } },
    { id: 'denver', name: 'Denver', costIndex: 1.08, categoryMultipliers: { loyer: 1.18, courses: 1.02, transport: 1.05, restaurants: 1.08, loisirs: 1.08, abonnements: 1.05, epargne: 1.0, autres: 1.05 } },
    { id: 'seattle', name: 'Seattle', costIndex: 1.30, categoryMultipliers: { loyer: 1.45, courses: 1.12, transport: 1.10, restaurants: 1.25, loisirs: 1.22, abonnements: 1.05, epargne: 1.0, autres: 1.18 } },
  ],
  canada: [
    { id: 'toronto', name: 'Toronto', costIndex: 1.20, categoryMultipliers: { loyer: 1.40, courses: 1.10, transport: 1.05, restaurants: 1.15, loisirs: 1.15, abonnements: 1.0, epargne: 1.0, autres: 1.12 } },
    { id: 'vancouver', name: 'Vancouver', costIndex: 1.25, categoryMultipliers: { loyer: 1.50, courses: 1.12, transport: 1.05, restaurants: 1.18, loisirs: 1.18, abonnements: 1.0, epargne: 1.0, autres: 1.15 } },
    { id: 'montreal', name: 'Montréal', costIndex: 0.95, categoryMultipliers: { loyer: 0.95, courses: 1.00, transport: 0.90, restaurants: 0.95, loisirs: 0.95, abonnements: 1.0, epargne: 1.0, autres: 0.95 } },
    { id: 'calgary', name: 'Calgary', costIndex: 1.00, categoryMultipliers: { loyer: 1.05, courses: 1.02, transport: 1.00, restaurants: 1.00, loisirs: 1.00, abonnements: 1.0, epargne: 1.0, autres: 1.00 } },
    { id: 'ottawa', name: 'Ottawa', costIndex: 1.02, categoryMultipliers: { loyer: 1.08, courses: 1.02, transport: 0.98, restaurants: 1.00, loisirs: 1.00, abonnements: 1.0, epargne: 1.0, autres: 1.00 } },
    { id: 'quebec_city', name: 'Québec', costIndex: 0.88, categoryMultipliers: { loyer: 0.85, courses: 0.95, transport: 0.85, restaurants: 0.88, loisirs: 0.90, abonnements: 1.0, epargne: 1.0, autres: 0.88 } },
  ],
  switzerland: [
    { id: 'zurich', name: 'Zurich', costIndex: 1.75, categoryMultipliers: { loyer: 2.00, courses: 1.50, transport: 1.40, restaurants: 1.70, loisirs: 1.60, abonnements: 1.15, epargne: 1.0, autres: 1.55 } },
    { id: 'geneva', name: 'Genève', costIndex: 1.70, categoryMultipliers: { loyer: 1.95, courses: 1.48, transport: 1.38, restaurants: 1.65, loisirs: 1.55, abonnements: 1.15, epargne: 1.0, autres: 1.50 } },
    { id: 'basel', name: 'Bâle', costIndex: 1.55, categoryMultipliers: { loyer: 1.70, courses: 1.40, transport: 1.30, restaurants: 1.50, loisirs: 1.45, abonnements: 1.15, epargne: 1.0, autres: 1.40 } },
    { id: 'bern', name: 'Berne', costIndex: 1.50, categoryMultipliers: { loyer: 1.60, courses: 1.38, transport: 1.28, restaurants: 1.45, loisirs: 1.42, abonnements: 1.15, epargne: 1.0, autres: 1.38 } },
    { id: 'lausanne', name: 'Lausanne', costIndex: 1.60, categoryMultipliers: { loyer: 1.80, courses: 1.42, transport: 1.32, restaurants: 1.55, loisirs: 1.48, abonnements: 1.15, epargne: 1.0, autres: 1.45 } },
  ],
  belgium: [
    { id: 'brussels', name: 'Bruxelles', costIndex: 1.05, categoryMultipliers: { loyer: 1.10, courses: 1.02, transport: 0.95, restaurants: 1.05, loisirs: 1.05, abonnements: 1.0, epargne: 1.0, autres: 1.02 } },
    { id: 'antwerp', name: 'Anvers', costIndex: 1.00, categoryMultipliers: { loyer: 1.02, courses: 1.00, transport: 0.92, restaurants: 1.00, loisirs: 1.00, abonnements: 1.0, epargne: 1.0, autres: 1.00 } },
    { id: 'ghent', name: 'Gand', costIndex: 0.95, categoryMultipliers: { loyer: 0.95, courses: 0.98, transport: 0.90, restaurants: 0.95, loisirs: 0.95, abonnements: 1.0, epargne: 1.0, autres: 0.95 } },
    { id: 'liege', name: 'Liège', costIndex: 0.88, categoryMultipliers: { loyer: 0.85, courses: 0.92, transport: 0.85, restaurants: 0.88, loisirs: 0.88, abonnements: 1.0, epargne: 1.0, autres: 0.88 } },
    { id: 'bruges', name: 'Bruges', costIndex: 0.98, categoryMultipliers: { loyer: 0.98, courses: 0.98, transport: 0.88, restaurants: 1.00, loisirs: 1.00, abonnements: 1.0, epargne: 1.0, autres: 0.98 } },
  ],
  netherlands: [
    { id: 'amsterdam', name: 'Amsterdam', costIndex: 1.25, categoryMultipliers: { loyer: 1.45, courses: 1.10, transport: 1.00, restaurants: 1.20, loisirs: 1.20, abonnements: 1.02, epargne: 1.0, autres: 1.15 } },
    { id: 'rotterdam', name: 'Rotterdam', costIndex: 1.08, categoryMultipliers: { loyer: 1.15, courses: 1.05, transport: 0.95, restaurants: 1.05, loisirs: 1.05, abonnements: 1.02, epargne: 1.0, autres: 1.05 } },
    { id: 'the_hague', name: 'La Haye', costIndex: 1.12, categoryMultipliers: { loyer: 1.20, courses: 1.05, transport: 0.95, restaurants: 1.10, loisirs: 1.10, abonnements: 1.02, epargne: 1.0, autres: 1.08 } },
    { id: 'utrecht', name: 'Utrecht', costIndex: 1.10, categoryMultipliers: { loyer: 1.18, courses: 1.05, transport: 0.95, restaurants: 1.08, loisirs: 1.08, abonnements: 1.02, epargne: 1.0, autres: 1.05 } },
    { id: 'eindhoven', name: 'Eindhoven', costIndex: 1.00, categoryMultipliers: { loyer: 1.05, courses: 1.00, transport: 0.92, restaurants: 1.00, loisirs: 1.00, abonnements: 1.02, epargne: 1.0, autres: 1.00 } },
  ],
};

/**
 * Get list of all supported countries
 */
export function getCountryList(): CountryInfo[] {
  return Object.values(COUNTRIES);
}

/**
 * Get a specific country by ID
 */
export function getCountry(countryId: SupportedCountry): CountryInfo {
  return COUNTRIES[countryId] || COUNTRIES.france;
}

/**
 * Get cities for a specific country
 */
export function getCitiesByCountry(countryId: SupportedCountry): CityInfo[] {
  return CITIES_BY_COUNTRY[countryId] || CITIES_BY_COUNTRY.france;
}

/**
 * Get a specific city by country and city ID
 */
export function getCity(countryId: SupportedCountry, cityId: string): CityInfo | null {
  const cities = getCitiesByCountry(countryId);
  return cities.find(c => c.id === cityId) || cities[0] || null;
}

/**
 * Get the cost of living index for a country/city combination
 */
export function getInternationalCostIndex(countryId: SupportedCountry, cityId: string): number {
  const city = getCity(countryId, cityId);
  return city?.costIndex || 1.0;
}

/**
 * Apply international cost of living adjustment to an amount
 */
export function adjustForInternationalCostOfLiving(
  amount: number,
  category: keyof CityInfo['categoryMultipliers'],
  countryId: SupportedCountry,
  cityId: string
): number {
  const city = getCity(countryId, cityId);
  if (!city) return amount;
  const multiplier = city.categoryMultipliers[category] || 1.0;
  return Math.round(amount * multiplier);
}

/**
 * Get a label describing the cost difference from global average
 */
export function getInternationalCostLabel(countryId: SupportedCountry, cityId: string): string {
  const index = getInternationalCostIndex(countryId, cityId);
  const diff = Math.round((index - 1) * 100);

  if (diff > 0) {
    return `+${diff}% vs moyenne mondiale`;
  } else if (diff < 0) {
    return `${diff}% vs moyenne mondiale`;
  }
  return 'Dans la moyenne mondiale';
}

// ==========================================
// LOCATION SELECTOR HELPERS
// ==========================================

/**
 * Location option for the compact selector
 */
export interface LocationOption {
  id: string;           // e.g., "france_paris"
  label: string;        // e.g., "Paris, France 🇫🇷"
  country: SupportedCountry;
  city: string;
  costIndex: number;
}

/**
 * Cost of living level
 */
export type CostOfLivingLevel = 'low' | 'medium' | 'high' | 'very_high';

/**
 * Get cost of living level from index
 * - Very High: index > 1.40
 * - High: index > 1.15
 * - Medium: 0.85 <= index <= 1.15
 * - Low: index < 0.85
 */
export function getCostOfLivingLevel(costIndex: number): CostOfLivingLevel {
  if (costIndex > 1.40) return 'very_high';
  if (costIndex > 1.15) return 'high';
  if (costIndex >= 0.85) return 'medium';
  return 'low';
}

/**
 * Get cost of living level label (localized)
 */
export function getCostOfLivingLevelLabel(level: CostOfLivingLevel, language: 'fr' | 'en' = 'fr'): string {
  const labels: Record<CostOfLivingLevel, { fr: string; en: string }> = {
    very_high: { fr: 'Très élevé', en: 'Very High' },
    high: { fr: 'Élevé', en: 'High' },
    medium: { fr: 'Moyen', en: 'Medium' },
    low: { fr: 'Bas', en: 'Low' },
  };
  return labels[level][language];
}

/**
 * Get cost of living level color class (with dark mode support)
 */
export function getCostOfLivingLevelColor(level: CostOfLivingLevel): string {
  switch (level) {
    case 'very_high': return 'text-red-600 dark:text-red-400';
    case 'high': return 'text-orange-500 dark:text-orange-400';
    case 'medium': return 'text-muted-foreground';
    case 'low': return 'text-green-600 dark:text-green-400';
  }
}

/**
 * Get all locations as a flat list for the selector
 */
export function getAllLocations(): LocationOption[] {
  const locations: LocationOption[] = [];

  for (const [countryId, cities] of Object.entries(CITIES_BY_COUNTRY)) {
    const country = COUNTRIES[countryId as SupportedCountry];
    for (const city of cities) {
      locations.push({
        id: `${countryId}_${city.id}`,
        label: `${city.name}, ${country.label} ${country.flag}`,
        country: countryId as SupportedCountry,
        city: city.id,
        costIndex: city.costIndex,
      });
    }
  }

  // Sort by label
  return locations.sort((a, b) => a.label.localeCompare(b.label));
}

/**
 * Find a location option by country and city
 */
export function findLocationOption(countryId: SupportedCountry, cityId: string): LocationOption | null {
  const country = COUNTRIES[countryId];
  const city = getCity(countryId, cityId);
  if (!country || !city) return null;

  return {
    id: `${countryId}_${cityId}`,
    label: `${city.name}, ${country.label} ${country.flag}`,
    country: countryId,
    city: cityId,
    costIndex: city.costIndex,
  };
}

/**
 * Cost of living profile definition
 */
export interface CostOfLivingProfile {
  id: CostOfLivingProfileId;
  label: string;
  description: string;
  examples: string[];
  /** Global index relative to national average (1.0 = average) */
  globalIndex: number;
  /** Category-specific adjustments (multipliers) */
  categoryMultipliers: {
    loyer: number;
    courses: number;
    transport: number;
    restaurants: number;
    loisirs: number;
    abonnements: number;
    epargne: number;
    autres: number;
  };
}

/**
 * All cost of living profiles
 * Coefficients are approximate and based on general data (INSEE, etc.)
 */
export const COST_OF_LIVING_PROFILES: Record<CostOfLivingProfileId, CostOfLivingProfile> = {
  paris_idf: {
    id: 'paris_idf',
    label: 'Paris / Île-de-France',
    description: 'Zone la plus chère de France',
    examples: ['Paris', 'Boulogne-Billancourt', 'Neuilly', 'Saint-Denis', 'Versailles'],
    globalIndex: 1.30,
    categoryMultipliers: {
      loyer: 1.50,        // Loyer très élevé
      courses: 1.15,      // Courses légèrement plus chères
      transport: 1.10,    // Navigo cher mais pratique
      restaurants: 1.35,  // Restos parisiens chers
      loisirs: 1.25,      // Sorties chères
      abonnements: 1.0,   // Même prix partout
      epargne: 1.0,       // Pas d'impact
      autres: 1.15,
    },
  },
  grande_metropole: {
    id: 'grande_metropole',
    label: 'Grande métropole',
    description: 'Grandes villes attractives avec coût élevé',
    examples: ['Lyon', 'Nice', 'Bordeaux', 'Aix-en-Provence', 'Annecy'],
    globalIndex: 1.15,
    categoryMultipliers: {
      loyer: 1.25,
      courses: 1.08,
      transport: 1.05,
      restaurants: 1.15,
      loisirs: 1.10,
      abonnements: 1.0,
      epargne: 1.0,
      autres: 1.08,
    },
  },
  grande_ville: {
    id: 'grande_ville',
    label: 'Grande ville',
    description: 'Métropoles régionales au coût modéré',
    examples: ['Toulouse', 'Nantes', 'Montpellier', 'Lille', 'Rennes', 'Strasbourg'],
    globalIndex: 1.00,
    categoryMultipliers: {
      loyer: 1.0,
      courses: 1.0,
      transport: 1.0,
      restaurants: 1.0,
      loisirs: 1.0,
      abonnements: 1.0,
      epargne: 1.0,
      autres: 1.0,
    },
  },
  ville_moyenne: {
    id: 'ville_moyenne',
    label: 'Ville moyenne',
    description: 'Villes de taille moyenne, coût de vie plus accessible',
    examples: ['Clermont-Ferrand', 'Dijon', 'Le Mans', 'Amiens', 'Reims', 'Brest'],
    globalIndex: 0.90,
    categoryMultipliers: {
      loyer: 0.80,
      courses: 0.95,
      transport: 0.90,
      restaurants: 0.85,
      loisirs: 0.90,
      abonnements: 1.0,
      epargne: 1.0,
      autres: 0.92,
    },
  },
  rural: {
    id: 'rural',
    label: 'Zone rurale / Petite ville',
    description: 'Zones rurales ou petites communes, coût de vie le plus bas',
    examples: ['Communes < 20 000 habitants', 'Zones rurales', 'Périphéries éloignées'],
    globalIndex: 0.80,
    categoryMultipliers: {
      loyer: 0.65,
      courses: 0.92,
      transport: 1.10,    // Voiture souvent nécessaire
      restaurants: 0.75,
      loisirs: 0.80,
      abonnements: 1.0,
      epargne: 1.0,
      autres: 0.85,
    },
  },
};

/**
 * Get all profiles as array for selects
 */
export function getCostOfLivingProfilesList(): CostOfLivingProfile[] {
  return Object.values(COST_OF_LIVING_PROFILES);
}

/**
 * Get a specific profile by ID
 */
export function getCostOfLivingProfile(id: CostOfLivingProfileId): CostOfLivingProfile {
  return COST_OF_LIVING_PROFILES[id] || COST_OF_LIVING_PROFILES.grande_ville;
}

/**
 * Apply cost of living adjustment to a budget amount
 */
export function adjustForCostOfLiving(
  amount: number,
  category: keyof CostOfLivingProfile['categoryMultipliers'],
  profileId: CostOfLivingProfileId
): number {
  const profile = getCostOfLivingProfile(profileId);
  const multiplier = profile.categoryMultipliers[category] || 1.0;
  return Math.round(amount * multiplier);
}

/**
 * Get a readable label for the cost difference
 */
export function getCostDifferenceLabel(profileId: CostOfLivingProfileId): string {
  const profile = getCostOfLivingProfile(profileId);
  const diff = Math.round((profile.globalIndex - 1) * 100);

  if (diff > 0) {
    return `+${diff}% vs moyenne nationale`;
  } else if (diff < 0) {
    return `${diff}% vs moyenne nationale`;
  }
  return 'Dans la moyenne nationale';
}

// ==========================================
// SCENARIO COMPARISON TYPES
// ==========================================

export interface BudgetScenario {
  id: string;
  name: string;
  salary: number;
  locationProfile: CostOfLivingProfileId;
  templateType: 'conservative' | 'balanced' | 'ambitious';
  customAdjustments: Record<string, number>;
}

export function createDefaultScenario(id: string, name: string): BudgetScenario {
  return {
    id,
    name,
    salary: 2500,
    locationProfile: 'grande_ville',
    templateType: 'balanced',
    customAdjustments: {},
  };
}

export function compareScenarios(
  scenarioA: BudgetScenario,
  scenarioB: BudgetScenario,
  budgetCategories: string[]
): {
  category: string;
  amountA: number;
  amountB: number;
  difference: number;
  percentDiff: number;
}[] {
  // This would be implemented with actual budget calculations
  // For now, return a placeholder structure
  return budgetCategories.map((category) => ({
    category,
    amountA: 0,
    amountB: 0,
    difference: 0,
    percentDiff: 0,
  }));
}
