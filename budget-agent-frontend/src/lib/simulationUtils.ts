// ==========================================
// SIMULATION UTILITIES
// Budget analysis, nudges, and summaries
// ==========================================

import { type SupportedCountry, getInternationalCostIndex } from './costOfLiving';

/**
 * Simulation summary for agent analysis
 */
export interface SimulationSummary {
  income: number;
  rent: number;
  restaurants: number;
  transport: number;
  groceries: number;
  subscriptions: number;
  leisure: number;
  savings: number;
  savingsRate: number; // as percentage (0-100)
  city?: string;
  country?: SupportedCountry;
  costOfLivingIndex?: number;
  // 50/30/20 rule breakdown
  needsShare: number;   // % of income (should be ~50%)
  wantsShare: number;   // % of income (should be ~30%)
  savingsShare: number; // % of income (should be ~20%)
  // Additional context
  totalExpenses: number;
  remainingAfterExpenses: number;
}

/**
 * Budget category (matches the app's internal structure)
 */
interface BudgetCategory {
  category: string;
  recommended: number;
  current: number;
  difference: number;
}

/**
 * Build a SimulationSummary from budget categories
 */
export function buildSimulationSummary(
  income: number,
  budgetCategories: BudgetCategory[],
  country?: SupportedCountry,
  city?: string
): SimulationSummary {
  // Extract amounts from categories
  const getAmount = (catName: string): number => {
    const cat = budgetCategories.find(
      c => c.category.toLowerCase() === catName.toLowerCase()
    );
    return cat?.recommended || 0;
  };

  const rent = getAmount('loyer');
  const groceries = getAmount('courses');
  const transport = getAmount('transport');
  const subscriptions = getAmount('abonnements');
  const restaurants = getAmount('restaurants');
  const leisure = getAmount('loisirs');
  const savings = getAmount('epargne');
  const others = getAmount('autres');

  const totalExpenses = rent + groceries + transport + subscriptions + restaurants + leisure + others;
  const savingsRate = income > 0 ? (savings / income) * 100 : 0;

  // 50/30/20 rule calculations
  // Needs: rent, groceries, transport, subscriptions
  const needs = rent + groceries + transport + subscriptions;
  // Wants: restaurants, leisure, others
  const wants = restaurants + leisure + others;
  // Savings: epargne

  const needsShare = income > 0 ? (needs / income) * 100 : 0;
  const wantsShare = income > 0 ? (wants / income) * 100 : 0;
  const savingsShare = income > 0 ? (savings / income) * 100 : 0;

  // Get cost of living index if location provided
  let costOfLivingIndex: number | undefined;
  if (country && city) {
    costOfLivingIndex = getInternationalCostIndex(country, city);
  }

  return {
    income,
    rent,
    restaurants,
    transport,
    groceries,
    subscriptions,
    leisure,
    savings,
    savingsRate: Math.round(savingsRate * 10) / 10,
    city,
    country,
    costOfLivingIndex,
    needsShare: Math.round(needsShare * 10) / 10,
    wantsShare: Math.round(wantsShare * 10) / 10,
    savingsShare: Math.round(savingsShare * 10) / 10,
    totalExpenses,
    remainingAfterExpenses: income - totalExpenses - savings,
  };
}

// ==========================================
// BUDGET NUDGES SYSTEM
// ==========================================

export type NudgeSeverity = 'info' | 'warning' | 'critical';
export type NudgeCategory = 'rent' | 'savings' | 'restaurants' | 'leisure' | 'transport' | 'general' | 'rule_50_30_20';

export interface BudgetNudge {
  id: string;
  category: NudgeCategory;
  severity: NudgeSeverity;
  title: string;
  message: string;
  suggestion?: string;
  /** The value that triggered this nudge (e.g., "42%") */
  triggerValue?: string;
  /** The threshold that was exceeded */
  threshold?: string;
}

/**
 * Get intelligent nudges based on budget rules
 */
export function getBudgetNudges(
  summary: SimulationSummary,
  language: 'fr' | 'en' = 'fr'
): BudgetNudge[] {
  const nudges: BudgetNudge[] = [];
  const { income } = summary;

  if (income <= 0) return nudges;

  // ==========================================
  // RULE: Rent > 35-40% of income
  // ==========================================
  const rentPercent = (summary.rent / income) * 100;

  if (rentPercent > 40) {
    nudges.push({
      id: 'rent-critical',
      category: 'rent',
      severity: 'critical',
      title: language === 'fr' ? 'Loyer trop élevé' : 'Rent too high',
      message: language === 'fr'
        ? `Votre loyer représente ${Math.round(rentPercent)}% de vos revenus. Les experts recommandent de ne pas dépasser 33-35%.`
        : `Your rent is ${Math.round(rentPercent)}% of your income. Experts recommend staying below 33-35%.`,
      suggestion: language === 'fr'
        ? 'Envisagez un logement moins cher ou une colocation pour réduire cette charge.'
        : 'Consider a cheaper housing option or roommates to reduce this burden.',
      triggerValue: `${Math.round(rentPercent)}%`,
      threshold: '40%',
    });
  } else if (rentPercent > 35) {
    nudges.push({
      id: 'rent-warning',
      category: 'rent',
      severity: 'warning',
      title: language === 'fr' ? 'Loyer élevé' : 'High rent',
      message: language === 'fr'
        ? `Votre loyer représente ${Math.round(rentPercent)}% de vos revenus. C'est légèrement au-dessus des recommandations (33%).`
        : `Your rent is ${Math.round(rentPercent)}% of your income. This is slightly above the recommended 33%.`,
      suggestion: language === 'fr'
        ? 'Surveillez vos autres dépenses pour compenser ce poste élevé.'
        : 'Monitor your other expenses to compensate for this high item.',
      triggerValue: `${Math.round(rentPercent)}%`,
      threshold: '35%',
    });
  }

  // ==========================================
  // RULE: Savings < 10% with comfortable income
  // ==========================================
  const savingsPercent = summary.savingsRate;
  const isComfortableIncome = income >= 2000; // Considered comfortable for this rule

  if (savingsPercent < 5 && isComfortableIncome) {
    nudges.push({
      id: 'savings-critical',
      category: 'savings',
      severity: 'critical',
      title: language === 'fr' ? 'Épargne insuffisante' : 'Insufficient savings',
      message: language === 'fr'
        ? `Vous n'épargnez que ${Math.round(savingsPercent)}% de vos revenus. Il est crucial de constituer une épargne de précaution.`
        : `You're only saving ${Math.round(savingsPercent)}% of your income. Building an emergency fund is crucial.`,
      suggestion: language === 'fr'
        ? 'Visez au moins 10% d\'épargne. La règle 50/30/20 recommande 20%.'
        : 'Aim for at least 10% savings. The 50/30/20 rule recommends 20%.',
      triggerValue: `${Math.round(savingsPercent)}%`,
      threshold: '10%',
    });
  } else if (savingsPercent < 10 && isComfortableIncome) {
    nudges.push({
      id: 'savings-warning',
      category: 'savings',
      severity: 'warning',
      title: language === 'fr' ? 'Épargne faible' : 'Low savings',
      message: language === 'fr'
        ? `Vous épargnez ${Math.round(savingsPercent)}% de vos revenus. C'est en dessous des recommandations (10-20%).`
        : `You're saving ${Math.round(savingsPercent)}% of your income. This is below recommendations (10-20%).`,
      suggestion: language === 'fr'
        ? 'Essayez d\'augmenter progressivement votre épargne mensuelle.'
        : 'Try to gradually increase your monthly savings.',
      triggerValue: `${Math.round(savingsPercent)}%`,
      threshold: '10%',
    });
  }

  // ==========================================
  // RULE: Restaurants > 10-15% of income
  // ==========================================
  const restaurantsPercent = (summary.restaurants / income) * 100;

  if (restaurantsPercent > 15) {
    nudges.push({
      id: 'restaurants-critical',
      category: 'restaurants',
      severity: 'critical',
      title: language === 'fr' ? 'Budget restaurants excessif' : 'Excessive restaurant budget',
      message: language === 'fr'
        ? `Les restaurants représentent ${Math.round(restaurantsPercent)}% de vos revenus. C'est un poste souvent sous-estimé.`
        : `Restaurants represent ${Math.round(restaurantsPercent)}% of your income. This is often an underestimated expense.`,
      suggestion: language === 'fr'
        ? 'Essayez le meal prep ou limitez les sorties à 2-3 fois par semaine.'
        : 'Try meal prepping or limit eating out to 2-3 times per week.',
      triggerValue: `${Math.round(restaurantsPercent)}%`,
      threshold: '15%',
    });
  } else if (restaurantsPercent > 10) {
    nudges.push({
      id: 'restaurants-warning',
      category: 'restaurants',
      severity: 'warning',
      title: language === 'fr' ? 'Budget restaurants élevé' : 'High restaurant budget',
      message: language === 'fr'
        ? `Les restaurants représentent ${Math.round(restaurantsPercent)}% de vos revenus.`
        : `Restaurants represent ${Math.round(restaurantsPercent)}% of your income.`,
      suggestion: language === 'fr'
        ? 'Quelques repas maison de plus par semaine pourraient faire la différence.'
        : 'A few more home-cooked meals per week could make a difference.',
      triggerValue: `${Math.round(restaurantsPercent)}%`,
      threshold: '10%',
    });
  }

  // ==========================================
  // RULE: Leisure + Restaurants > 20% (wants too high)
  // ==========================================
  const wantsPercent = ((summary.leisure + summary.restaurants) / income) * 100;

  if (wantsPercent > 25) {
    nudges.push({
      id: 'wants-warning',
      category: 'leisure',
      severity: 'warning',
      title: language === 'fr' ? 'Loisirs et sorties élevés' : 'High leisure spending',
      message: language === 'fr'
        ? `Vos dépenses "plaisir" (loisirs + restos) représentent ${Math.round(wantsPercent)}% de vos revenus.`
        : `Your "wants" (leisure + restaurants) represent ${Math.round(wantsPercent)}% of your income.`,
      suggestion: language === 'fr'
        ? 'La règle 50/30/20 suggère de limiter les envies à 30% max.'
        : 'The 50/30/20 rule suggests limiting wants to 30% max.',
      triggerValue: `${Math.round(wantsPercent)}%`,
      threshold: '25%',
    });
  }

  // ==========================================
  // RULE: 50/30/20 Compliance Check
  // ==========================================
  const needsPercent = summary.needsShare;

  if (needsPercent > 55) {
    nudges.push({
      id: '50-30-20-needs',
      category: 'rule_50_30_20',
      severity: needsPercent > 65 ? 'critical' : 'warning',
      title: language === 'fr' ? 'Besoins essentiels élevés' : 'High essential needs',
      message: language === 'fr'
        ? `Vos besoins essentiels (loyer, courses, transport) représentent ${Math.round(needsPercent)}% de vos revenus. La règle 50/30/20 recommande 50%.`
        : `Your essential needs (rent, groceries, transport) are ${Math.round(needsPercent)}% of income. The 50/30/20 rule recommends 50%.`,
      suggestion: language === 'fr'
        ? 'Cherchez à optimiser le loyer ou le transport pour retrouver de la marge.'
        : 'Look for ways to optimize rent or transport to regain flexibility.',
      triggerValue: `${Math.round(needsPercent)}%`,
      threshold: '50%',
    });
  }

  // ==========================================
  // POSITIVE NUDGE: Good savings rate
  // ==========================================
  if (savingsPercent >= 20) {
    nudges.push({
      id: 'savings-excellent',
      category: 'savings',
      severity: 'info',
      title: language === 'fr' ? 'Excellente épargne !' : 'Excellent savings!',
      message: language === 'fr'
        ? `Bravo ! Vous épargnez ${Math.round(savingsPercent)}% de vos revenus. C'est conforme à la règle 50/30/20.`
        : `Great job! You're saving ${Math.round(savingsPercent)}% of your income. This follows the 50/30/20 rule.`,
      triggerValue: `${Math.round(savingsPercent)}%`,
    });
  }

  // ==========================================
  // POSITIVE NUDGE: Budget well balanced
  // ==========================================
  if (needsPercent <= 50 && summary.wantsShare <= 30 && savingsPercent >= 15) {
    nudges.push({
      id: 'balanced-budget',
      category: 'general',
      severity: 'info',
      title: language === 'fr' ? 'Budget équilibré' : 'Balanced budget',
      message: language === 'fr'
        ? 'Votre budget respecte globalement la règle 50/30/20. Continuez ainsi !'
        : 'Your budget generally follows the 50/30/20 rule. Keep it up!',
    });
  }

  return nudges;
}

/**
 * Get nudge icon based on severity
 */
export function getNudgeIcon(severity: NudgeSeverity): string {
  switch (severity) {
    case 'critical': return '🚨';
    case 'warning': return '⚠️';
    case 'info': return '💡';
  }
}

/**
 * Get nudge color classes based on severity
 */
export function getNudgeColorClasses(severity: NudgeSeverity): {
  bg: string;
  border: string;
  text: string;
  icon: string;
} {
  switch (severity) {
    case 'critical':
      return {
        bg: 'bg-red-50',
        border: 'border-red-200',
        text: 'text-red-800',
        icon: 'text-red-500',
      };
    case 'warning':
      return {
        bg: 'bg-amber-50',
        border: 'border-amber-200',
        text: 'text-amber-800',
        icon: 'text-amber-500',
      };
    case 'info':
      return {
        bg: 'bg-blue-50',
        border: 'border-blue-200',
        text: 'text-blue-800',
        icon: 'text-blue-500',
      };
  }
}

// ==========================================
// CATEGORY INSIGHTS (50/30/20 RULE)
// ==========================================

export interface CategoryInsight {
  categoryId: string;
  name: string;
  rule5030_20Category: 'needs' | 'wants' | 'savings';
  description: string;
  tips: string[];
  targetPercentage: string;
  benchmarkRange: { min: number; max: number };
}

export const CATEGORY_INSIGHTS: Record<string, CategoryInsight> = {
  loyer: {
    categoryId: 'loyer',
    name: 'Loyer',
    rule5030_20Category: 'needs',
    description: 'Le loyer est un besoin essentiel. La règle générale est de ne pas dépasser 33% de vos revenus nets.',
    tips: [
      'Considérez la colocation pour réduire les coûts',
      'Négociez votre loyer au renouvellement du bail',
      'Évaluez les aides au logement (APL)',
      'Comparez régulièrement avec les prix du marché',
    ],
    targetPercentage: '25-33%',
    benchmarkRange: { min: 25, max: 35 },
  },
  courses: {
    categoryId: 'courses',
    name: 'Courses',
    rule5030_20Category: 'needs',
    description: 'Les courses alimentaires sont un besoin essentiel. Un budget maîtrisé passe par la planification.',
    tips: [
      'Faites une liste avant de faire vos courses',
      'Privilégiez les produits de saison',
      'Comparez les prix entre enseignes',
      'Évitez le gaspillage avec le meal prep',
    ],
    targetPercentage: '10-15%',
    benchmarkRange: { min: 10, max: 15 },
  },
  transport: {
    categoryId: 'transport',
    name: 'Transport',
    rule5030_20Category: 'needs',
    description: 'Le transport pour aller au travail est un besoin. Optimisez ce poste selon votre situation.',
    tips: [
      'Évaluez le vélo ou la marche pour les courts trajets',
      'Les transports en commun sont souvent plus économiques',
      'Le covoiturage peut réduire vos frais',
      'Vérifiez les aides employeur (forfait mobilité)',
    ],
    targetPercentage: '5-15%',
    benchmarkRange: { min: 5, max: 15 },
  },
  abonnements: {
    categoryId: 'abonnements',
    name: 'Abonnements',
    rule5030_20Category: 'needs',
    description: 'Téléphone et internet sont des besoins modernes. Attention aux abonnements superflus.',
    tips: [
      'Faites le tri dans vos abonnements streaming',
      'Négociez vos forfaits téléphone/internet',
      'Partagez certains abonnements en famille',
      'Résiliez ce que vous n\'utilisez plus',
    ],
    targetPercentage: '3-6%',
    benchmarkRange: { min: 3, max: 8 },
  },
  restaurants: {
    categoryId: 'restaurants',
    name: 'Restaurants',
    rule5030_20Category: 'wants',
    description: 'Les restaurants sont des envies, pas des besoins. C\'est souvent un poste sous-estimé.',
    tips: [
      'Fixez un nombre de sorties max par mois',
      'Profitez des formules déjeuner moins chères',
      'Cuisinez plus à la maison',
      'Utilisez des apps de réduction (TheFork, etc.)',
    ],
    targetPercentage: '5-10%',
    benchmarkRange: { min: 5, max: 12 },
  },
  loisirs: {
    categoryId: 'loisirs',
    name: 'Loisirs',
    rule5030_20Category: 'wants',
    description: 'Les loisirs sont importants pour le bien-être mais doivent rester dans un budget raisonnable.',
    tips: [
      'Cherchez les activités gratuites ou à prix réduit',
      'Les bibliothèques offrent bien plus que des livres',
      'Profitez des journées du patrimoine, musées gratuits',
      'Priorisez les expériences qui vous rendent vraiment heureux',
    ],
    targetPercentage: '5-10%',
    benchmarkRange: { min: 5, max: 12 },
  },
  epargne: {
    categoryId: 'epargne',
    name: 'Épargne',
    rule5030_20Category: 'savings',
    description: 'L\'épargne est cruciale pour votre sécurité financière. La règle 50/30/20 recommande 20%.',
    tips: [
      'Automatisez votre épargne en début de mois',
      'Constituez d\'abord un fonds d\'urgence (3-6 mois de dépenses)',
      'Diversifiez : Livret A, PEA, assurance-vie',
      'Épargnez d\'abord, dépensez ensuite',
    ],
    targetPercentage: '15-20%',
    benchmarkRange: { min: 10, max: 25 },
  },
  autres: {
    categoryId: 'autres',
    name: 'Autres',
    rule5030_20Category: 'wants',
    description: 'Catégorie fourre-tout pour les dépenses diverses. Gardez un œil dessus.',
    tips: [
      'Catégorisez mieux vos dépenses pour mieux les comprendre',
      'Évitez les achats impulsifs',
      'Attendez 24h avant un achat non planifié',
      'Fixez-vous un budget "plaisir" mensuel',
    ],
    targetPercentage: '5-10%',
    benchmarkRange: { min: 3, max: 10 },
  },
};

/**
 * Get insight for a category
 */
export function getCategoryInsight(categoryId: string): CategoryInsight | null {
  return CATEGORY_INSIGHTS[categoryId.toLowerCase()] || null;
}

/**
 * Get 50/30/20 rule explanation
 */
export function get503020RuleExplanation(language: 'fr' | 'en' = 'fr'): {
  title: string;
  description: string;
  categories: Array<{
    name: string;
    percentage: string;
    description: string;
    examples: string[];
  }>;
} {
  if (language === 'en') {
    return {
      title: 'The 50/30/20 Rule',
      description: 'A simple budgeting method to allocate your after-tax income into three categories.',
      categories: [
        {
          name: 'Needs',
          percentage: '50%',
          description: 'Essential expenses you must pay.',
          examples: ['Rent/Mortgage', 'Groceries', 'Transportation', 'Insurance', 'Utilities'],
        },
        {
          name: 'Wants',
          percentage: '30%',
          description: 'Non-essential expenses for enjoyment.',
          examples: ['Restaurants', 'Entertainment', 'Hobbies', 'Vacations', 'Shopping'],
        },
        {
          name: 'Savings',
          percentage: '20%',
          description: 'Money for your future.',
          examples: ['Emergency fund', 'Retirement', 'Investments', 'Debt repayment'],
        },
      ],
    };
  }

  return {
    title: 'La règle 50/30/20',
    description: 'Une méthode simple pour répartir votre revenu net en trois catégories.',
    categories: [
      {
        name: 'Besoins',
        percentage: '50%',
        description: 'Les dépenses essentielles et obligatoires.',
        examples: ['Loyer', 'Courses', 'Transport', 'Assurances', 'Factures'],
      },
      {
        name: 'Envies',
        percentage: '30%',
        description: 'Les dépenses non essentielles pour le plaisir.',
        examples: ['Restaurants', 'Sorties', 'Loisirs', 'Vacances', 'Shopping'],
      },
      {
        name: 'Épargne',
        percentage: '20%',
        description: 'L\'argent pour votre avenir.',
        examples: ['Fonds d\'urgence', 'Retraite', 'Investissements', 'Remboursement dettes'],
      },
    ],
  };
}
