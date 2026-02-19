import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

const router = Router();
const prisma = new PrismaClient();

// Types pour les assets
type AssetType = 'savings' | 'stocks' | 'crypto' | 'real_estate' | 'other';

// ============ FAKE DATA POUR DEMO ============
const USE_FAKE_DATA = true; // Mettre à false pour utiliser les vraies données

const FAKE_OVERVIEW = {
  totalWealth: 15000,
  monthlySavings: 500,
  savingsRate: 15.6,
  savingsChange: 11.1,
  monthlyIncome: 3200,
  monthlyExpenses: 2700,
  diversificationScore: 7.2,
  allocation: [
    { type: 'savings', label: 'Épargne liquide', amount: 8000, percentage: 53.3, recommended: { min: 10, max: 30 }, count: 2 },
    { type: 'stocks', label: 'Actions & ETF', amount: 5000, percentage: 33.3, recommended: { min: 30, max: 60 }, count: 1 },
    { type: 'crypto', label: 'Crypto-monnaies', amount: 2000, percentage: 13.3, recommended: { min: 0, max: 5 }, count: 1 },
  ],
  assets: [
    { id: 'fake-1', assetType: 'savings', name: 'Livret A', amount: 5000, currency: 'EUR', acquisitionDate: null, notes: null },
    { id: 'fake-2', assetType: 'savings', name: 'Compte épargne', amount: 3000, currency: 'EUR', acquisitionDate: null, notes: null },
    { id: 'fake-3', assetType: 'stocks', name: 'ETF World', amount: 5000, currency: 'EUR', acquisitionDate: '2023-06-15', notes: null },
    { id: 'fake-4', assetType: 'crypto', name: 'Bitcoin', amount: 2000, currency: 'EUR', acquisitionDate: '2023-01-10', notes: null },
  ],
};

const FAKE_RULE_50_30_20 = {
  totalIncome: 3200,
  breakdown: {
    essentials: { amount: 1760, percent: 55, recommended: 50, status: 'warning' },
    leisure: { amount: 800, percent: 25, recommended: 30, status: 'good' },
    savings: { amount: 640, percent: 20, recommended: 20, status: 'good' },
  },
  overallStatus: 'good',
  tips: [
    'Tes dépenses essentielles représentent 55% de tes revenus (recommandé: max 50%). Cherche des moyens de réduire tes charges fixes.',
    'Bon travail sur l\'épargne ! Tu atteins les 20% recommandés.',
  ],
};

const FAKE_DIVERSIFICATION = {
  score: 7.2,
  maxScore: 10,
  totalWealth: 15000,
  breakdown: [
    { type: 'savings', label: 'Épargne liquide', amount: 8000, percentage: 53, recommended: { min: 10, max: 30, label: 'Épargne liquide' } },
    { type: 'stocks', label: 'Actions & ETF', amount: 5000, percentage: 33, recommended: { min: 30, max: 60, label: 'Actions & ETF' } },
    { type: 'crypto', label: 'Crypto-monnaies', amount: 2000, percentage: 13, recommended: { min: 0, max: 5, label: 'Crypto-monnaies' } },
  ],
  recommendations: [
    { type: 'warning', message: 'Tu as 53% en Épargne liquide. C\'est au-dessus de la fourchette recommandée (10-30%).', action: 'Envisage de diversifier vers d\'autres types d\'actifs.' },
    { type: 'info', message: 'Tu as 13% en Crypto-monnaies. C\'est au-dessus de la fourchette recommandée (0-5%).', action: 'Attention au risque élevé des crypto-monnaies.' },
  ],
};

const FAKE_ASSETS = [
  { id: 'fake-1', assetType: 'savings', name: 'Livret A', amount: 5000, currency: 'EUR', acquisitionDate: null, notes: null },
  { id: 'fake-2', assetType: 'savings', name: 'Compte épargne', amount: 3000, currency: 'EUR', acquisitionDate: null, notes: null },
  { id: 'fake-3', assetType: 'stocks', name: 'ETF World', amount: 5000, currency: 'EUR', acquisitionDate: '2023-06-15', notes: null },
  { id: 'fake-4', assetType: 'crypto', name: 'Bitcoin', amount: 2000, currency: 'EUR', acquisitionDate: '2023-01-10', notes: null },
];

const FAKE_OPPORTUNITIES = {
  recommendations: [
    {
      id: 'opp-1',
      title: 'Abonnements inutilisés détectés',
      message: 'Tu as 3 abonnements qui n\'ont pas été utilisés ce mois. Annule-les pour économiser.',
      impact: 'high',
      potentialSavings: 45,
      effortLevel: 'easy',
    },
    {
      id: 'opp-2',
      title: 'Optimise tes dépenses restaurant',
      message: 'En réduisant de 20%, tu économiserais 30€/mois soit 360€/an.',
      impact: 'medium',
      potentialSavings: 30,
      effortLevel: 'medium',
    },
    {
      id: 'opp-3',
      title: 'Augmente ton taux d\'épargne',
      message: 'Pour atteindre 25% d\'épargne, mets de côté 160€ de plus par mois.',
      impact: 'low',
      potentialSavings: 160,
      effortLevel: 'hard',
    },
  ],
  opportunities: [
    {
      type: 'tip',
      title: 'Rééquilibre ton patrimoine',
      message: 'Tu as trop d\'épargne liquide (53%). Investis une partie en actions pour de meilleurs rendements long terme.',
      potentialSavings: null,
      effortLevel: 'medium',
    },
  ],
};
// ============ FIN FAKE DATA ============

// Pourcentages recommandés pour la diversification
const RECOMMENDED_ALLOCATION: Record<AssetType, { min: number; max: number; label: string }> = {
  savings: { min: 10, max: 30, label: 'Épargne liquide' },
  stocks: { min: 30, max: 60, label: 'Actions & ETF' },
  real_estate: { min: 0, max: 30, label: 'Immobilier' },
  crypto: { min: 0, max: 5, label: 'Crypto-monnaies' },
  other: { min: 0, max: 20, label: 'Autres placements' },
};

/**
 * Calcule le score de diversification (sur 10)
 */
function calculateDiversificationScore(assets: Array<{ assetType: string; amount: number }>): number {
  if (assets.length === 0) return 0;

  const total = assets.reduce((sum, a) => sum + a.amount, 0);
  if (total === 0) return 0;

  // Compte les types d'actifs avec un montant significatif (> 5% du total)
  const significantTypes = new Set<string>();
  const allocations: Record<string, number> = {};

  for (const asset of assets) {
    const percentage = (asset.amount / total) * 100;
    allocations[asset.assetType] = (allocations[asset.assetType] || 0) + percentage;
    if (percentage >= 5) {
      significantTypes.add(asset.assetType);
    }
  }

  // Score de base selon le nombre de types d'actifs
  let score = 0;
  const typeCount = significantTypes.size;
  if (typeCount === 1) score = 3;
  else if (typeCount === 2) score = 5;
  else if (typeCount === 3) score = 7;
  else if (typeCount >= 4) score = 8;

  // Bonus/malus selon l'équilibre de la répartition
  let balanceScore = 0;
  for (const [type, percentage] of Object.entries(allocations)) {
    const recommended = RECOMMENDED_ALLOCATION[type as AssetType];
    if (recommended) {
      if (percentage >= recommended.min && percentage <= recommended.max) {
        balanceScore += 0.5; // Dans la fourchette recommandée
      } else if (percentage > recommended.max * 1.5 || percentage < recommended.min * 0.5) {
        balanceScore -= 0.3; // Trop déséquilibré
      }
    }
  }

  score = Math.min(10, Math.max(0, score + balanceScore));
  return Math.round(score * 10) / 10;
}

/**
 * GET /api/savings/overview
 * Vue d'ensemble de l'épargne et des investissements
 */
router.get('/overview', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Retourne les fake data pour la démo
    if (USE_FAKE_DATA) {
      console.log('[Savings API] Returning FAKE overview data for demo');
      return res.json(FAKE_OVERVIEW);
    }

    // Récupère tous les actifs
    const assets = await prisma.asset.findMany({
      where: { userId },
      orderBy: { amount: 'desc' },
    });

    // Calcule le patrimoine total
    const totalWealth = assets.reduce((sum, a) => sum + Number(a.amount), 0);

    // Groupe par type d'actif
    const assetsByType: Record<string, { amount: number; count: number; assets: typeof assets }> = {};
    for (const asset of assets) {
      if (!assetsByType[asset.assetType]) {
        assetsByType[asset.assetType] = { amount: 0, count: 0, assets: [] };
      }
      assetsByType[asset.assetType].amount += Number(asset.amount);
      assetsByType[asset.assetType].count += 1;
      assetsByType[asset.assetType].assets.push(asset);
    }

    // Calcule les pourcentages par type
    const allocation = Object.entries(assetsByType).map(([type, data]) => ({
      type,
      label: RECOMMENDED_ALLOCATION[type as AssetType]?.label || type,
      amount: data.amount,
      percentage: totalWealth > 0 ? Math.round((data.amount / totalWealth) * 1000) / 10 : 0,
      recommended: RECOMMENDED_ALLOCATION[type as AssetType] || { min: 0, max: 100 },
      count: data.count,
    }));

    // Récupère les transactions du mois pour calculer l'épargne mensuelle
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startOfMonth, lte: endOfMonth },
      },
    });

    let monthlyIncome = 0;
    let monthlyExpenses = 0;

    for (const tx of transactions) {
      if (tx.type === 'credit' || tx.amount > 0) {
        monthlyIncome += Math.abs(tx.amount);
      } else {
        monthlyExpenses += Math.abs(tx.amount);
      }
    }

    const monthlySavings = monthlyIncome - monthlyExpenses;
    const savingsRate = monthlyIncome > 0 ? Math.round((monthlySavings / monthlyIncome) * 1000) / 10 : 0;

    // Calcule l'épargne du mois dernier pour comparaison
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    const lastMonthTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: lastMonthStart, lte: lastMonthEnd },
      },
    });

    let lastMonthIncome = 0;
    let lastMonthExpenses = 0;

    for (const tx of lastMonthTransactions) {
      if (tx.type === 'credit' || tx.amount > 0) {
        lastMonthIncome += Math.abs(tx.amount);
      } else {
        lastMonthExpenses += Math.abs(tx.amount);
      }
    }

    const lastMonthSavings = lastMonthIncome - lastMonthExpenses;
    const savingsChange = lastMonthSavings !== 0
      ? Math.round(((monthlySavings - lastMonthSavings) / Math.abs(lastMonthSavings)) * 100)
      : 0;

    // Calcule le score de diversification
    const diversificationScore = calculateDiversificationScore(
      assets.map((a) => ({ assetType: a.assetType, amount: Number(a.amount) }))
    );

    res.json({
      totalWealth,
      monthlySavings,
      savingsRate,
      savingsChange,
      monthlyIncome,
      monthlyExpenses,
      diversificationScore,
      allocation,
      assets: assets.map((a) => ({
        ...a,
        amount: Number(a.amount),
      })),
    });
  } catch (error) {
    console.error('Erreur GET /savings/overview:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/savings/rule-50-30-20
 * Analyse de la règle 50/30/20
 */
router.get('/rule-50-30-20', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Retourne les fake data pour la démo
    if (USE_FAKE_DATA) {
      console.log('[Savings API] Returning FAKE rule 50/30/20 data for demo');
      return res.json(FAKE_RULE_50_30_20);
    }

    // Récupère les transactions du mois
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startOfMonth, lte: endOfMonth },
      },
    });

    // Catégories considérées comme "besoins essentiels"
    const essentialCategories = ['loyer', 'charges', 'electricite', 'eau', 'gaz', 'assurance', 'sante', 'transport', 'courses', 'alimentation', 'internet', 'telephone'];

    // Catégories considérées comme "loisirs"
    const leisureCategories = ['restaurants', 'sorties', 'loisirs', 'shopping', 'vetements', 'voyages', 'abonnements', 'divertissement', 'cadeaux'];

    // Catégories considérées comme "épargne"
    const savingsCategories = ['epargne', 'investissement', 'savings', 'investment'];

    let totalIncome = 0;
    let essentials = 0;
    let leisure = 0;
    let savings = 0;
    let other = 0;

    for (const tx of transactions) {
      if (tx.type === 'credit' || tx.amount > 0) {
        totalIncome += Math.abs(tx.amount);
      } else {
        const amount = Math.abs(tx.amount);
        const category = tx.category.toLowerCase();

        if (essentialCategories.some((c) => category.includes(c))) {
          essentials += amount;
        } else if (leisureCategories.some((c) => category.includes(c))) {
          leisure += amount;
        } else if (savingsCategories.some((c) => category.includes(c))) {
          savings += amount;
        } else {
          other += amount;
        }
      }
    }

    // Si pas de catégorie épargne explicite, calcule depuis le solde
    if (savings === 0) {
      savings = Math.max(0, totalIncome - essentials - leisure - other);
    }

    const totalExpenses = essentials + leisure + other;

    // Calcule les pourcentages
    const essentialsPercent = totalIncome > 0 ? Math.round((essentials / totalIncome) * 100) : 0;
    const leisurePercent = totalIncome > 0 ? Math.round((leisure / totalIncome) * 100) : 0;
    const savingsPercent = totalIncome > 0 ? Math.round((savings / totalIncome) * 100) : 0;

    // Évalue le respect de la règle
    const isEssentialsOk = essentialsPercent <= 55;
    const isLeisureOk = leisurePercent <= 35;
    const isSavingsOk = savingsPercent >= 15;

    const overallStatus = isEssentialsOk && isLeisureOk && isSavingsOk ? 'good' : 'warning';

    // Génère des conseils
    const tips: string[] = [];
    if (!isEssentialsOk) {
      tips.push(`Tes dépenses essentielles représentent ${essentialsPercent}% de tes revenus (recommandé: max 50%). Cherche des moyens de réduire tes charges fixes.`);
    }
    if (!isLeisureOk) {
      tips.push(`Tes loisirs représentent ${leisurePercent}% de tes revenus (recommandé: max 30%). Envisage de réduire certaines dépenses non essentielles.`);
    }
    if (!isSavingsOk) {
      tips.push(`Tu épargnes seulement ${savingsPercent}% de tes revenus (recommandé: min 20%). Essaie d'augmenter ton épargne automatique.`);
    }
    if (overallStatus === 'good') {
      tips.push('Bravo ! Tu respectes bien la règle 50/30/20. Continue ainsi !');
    }

    res.json({
      totalIncome,
      breakdown: {
        essentials: { amount: essentials, percent: essentialsPercent, recommended: 50, status: isEssentialsOk ? 'good' : 'warning' },
        leisure: { amount: leisure, percent: leisurePercent, recommended: 30, status: isLeisureOk ? 'good' : 'warning' },
        savings: { amount: savings, percent: savingsPercent, recommended: 20, status: isSavingsOk ? 'good' : 'warning' },
      },
      overallStatus,
      tips,
    });
  } catch (error) {
    console.error('Erreur GET /savings/rule-50-30-20:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/savings/diversification-score
 * Score de diversification détaillé
 */
router.get('/diversification-score', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Retourne les fake data pour la démo
    if (USE_FAKE_DATA) {
      console.log('[Savings API] Returning FAKE diversification data for demo');
      return res.json(FAKE_DIVERSIFICATION);
    }

    const assets = await prisma.asset.findMany({
      where: { userId },
    });

    const totalWealth = assets.reduce((sum, a) => sum + Number(a.amount), 0);

    // Groupe par type
    const byType: Record<string, number> = {};
    for (const asset of assets) {
      byType[asset.assetType] = (byType[asset.assetType] || 0) + Number(asset.amount);
    }

    const score = calculateDiversificationScore(
      assets.map((a) => ({ assetType: a.assetType, amount: Number(a.amount) }))
    );

    // Génère des recommandations
    const recommendations: Array<{ type: string; message: string; action: string }> = [];

    for (const [type, amount] of Object.entries(byType)) {
      const percentage = totalWealth > 0 ? (amount / totalWealth) * 100 : 0;
      const recommended = RECOMMENDED_ALLOCATION[type as AssetType];

      if (recommended) {
        if (percentage > recommended.max) {
          recommendations.push({
            type: 'warning',
            message: `Tu as ${Math.round(percentage)}% en ${recommended.label}. C'est au-dessus de la fourchette recommandée (${recommended.min}-${recommended.max}%).`,
            action: `Envisage de diversifier vers d'autres types d'actifs.`,
          });
        } else if (percentage < recommended.min && recommended.min > 0) {
          recommendations.push({
            type: 'info',
            message: `Tu as ${Math.round(percentage)}% en ${recommended.label}. Tu pourrais augmenter cette allocation (recommandé: ${recommended.min}-${recommended.max}%).`,
            action: `Considère d'investir davantage dans cette catégorie.`,
          });
        }
      }
    }

    // Vérifie les types manquants
    const missingTypes = Object.keys(RECOMMENDED_ALLOCATION).filter(
      (type) => !byType[type] && RECOMMENDED_ALLOCATION[type as AssetType].min > 0
    );

    for (const type of missingTypes) {
      const recommended = RECOMMENDED_ALLOCATION[type as AssetType];
      recommendations.push({
        type: 'info',
        message: `Tu n'as pas de ${recommended.label} dans ton patrimoine.`,
        action: `Envisage de diversifier vers ce type d'actif.`,
      });
    }

    res.json({
      score,
      maxScore: 10,
      totalWealth,
      breakdown: Object.entries(byType).map(([type, amount]) => ({
        type,
        label: RECOMMENDED_ALLOCATION[type as AssetType]?.label || type,
        amount,
        percentage: totalWealth > 0 ? Math.round((amount / totalWealth) * 100) : 0,
        recommended: RECOMMENDED_ALLOCATION[type as AssetType],
      })),
      recommendations,
    });
  } catch (error) {
    console.error('Erreur GET /savings/diversification-score:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/savings/opportunities
 * Opportunités d'économies détectées
 */
router.get('/opportunities', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Retourne les fake data pour la démo
    if (USE_FAKE_DATA) {
      console.log('[Savings API] Returning FAKE opportunities data for demo');
      return res.json(FAKE_OPPORTUNITIES);
    }

    // Récupère les recommandations existantes
    const recommendations = await prisma.savingsRecommendation.findMany({
      where: { userId, isDismissed: false },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    // Analyse les dépenses pour générer de nouvelles opportunités
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    const thisMonthTx = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startOfMonth },
        type: 'debit',
      },
    });

    const lastMonthTx = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: lastMonthStart, lte: lastMonthEnd },
        type: 'debit',
      },
    });

    // Analyse par catégorie
    const thisMonthByCategory: Record<string, number> = {};
    const lastMonthByCategory: Record<string, number> = {};

    for (const tx of thisMonthTx) {
      thisMonthByCategory[tx.category] = (thisMonthByCategory[tx.category] || 0) + Math.abs(tx.amount);
    }

    for (const tx of lastMonthTx) {
      lastMonthByCategory[tx.category] = (lastMonthByCategory[tx.category] || 0) + Math.abs(tx.amount);
    }

    // Génère des opportunités basées sur l'analyse
    const opportunities: Array<{
      type: string;
      title: string;
      message: string;
      potentialSavings: number | null;
      effortLevel: string;
    }> = [];

    // Détecte les augmentations significatives
    for (const [category, amount] of Object.entries(thisMonthByCategory)) {
      const lastMonth = lastMonthByCategory[category] || 0;
      if (lastMonth > 0) {
        const increase = ((amount - lastMonth) / lastMonth) * 100;
        if (increase > 20 && amount > 50) {
          opportunities.push({
            type: 'warning',
            title: `Hausse des dépenses en ${category}`,
            message: `Tes dépenses en ${category} ont augmenté de ${Math.round(increase)}% ce mois-ci (${Math.round(amount)}€ vs ${Math.round(lastMonth)}€).`,
            potentialSavings: Math.round(amount - lastMonth),
            effortLevel: 'medium',
          });
        }
      }
    }

    // Détecte les abonnements (dépenses récurrentes)
    const subscriptionCategories = ['abonnements', 'streaming', 'subscriptions'];
    const subscriptionTotal = Object.entries(thisMonthByCategory)
      .filter(([cat]) => subscriptionCategories.some((s) => cat.toLowerCase().includes(s)))
      .reduce((sum, [, amount]) => sum + amount, 0);

    if (subscriptionTotal > 100) {
      opportunities.push({
        type: 'tip',
        title: 'Revois tes abonnements',
        message: `Tu dépenses ${Math.round(subscriptionTotal)}€/mois en abonnements. Certains sont-ils vraiment utilisés ?`,
        potentialSavings: Math.round(subscriptionTotal * 0.3),
        effortLevel: 'easy',
      });
    }

    res.json({
      recommendations: recommendations.map((r) => ({
        ...r,
        potentialSavings: r.potentialSavings ? Number(r.potentialSavings) : null,
      })),
      opportunities,
    });
  } catch (error) {
    console.error('Erreur GET /savings/opportunities:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/savings/capacity
 * Calcule la capacité d'épargne
 */
router.get('/capacity', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Moyenne sur les 3 derniers mois
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: threeMonthsAgo },
      },
    });

    // Groupe par mois
    const monthlyData: Record<string, { income: number; fixedExpenses: number; variableExpenses: number }> = {};

    const fixedCategories = ['loyer', 'charges', 'electricite', 'eau', 'gaz', 'assurance', 'internet', 'telephone', 'credit'];

    for (const tx of transactions) {
      const monthKey = `${tx.date.getFullYear()}-${tx.date.getMonth()}`;
      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = { income: 0, fixedExpenses: 0, variableExpenses: 0 };
      }

      if (tx.type === 'credit' || tx.amount > 0) {
        monthlyData[monthKey].income += Math.abs(tx.amount);
      } else {
        const amount = Math.abs(tx.amount);
        if (fixedCategories.some((c) => tx.category.toLowerCase().includes(c))) {
          monthlyData[monthKey].fixedExpenses += amount;
        } else {
          monthlyData[monthKey].variableExpenses += amount;
        }
      }
    }

    const months = Object.values(monthlyData);
    const avgIncome = months.length > 0 ? months.reduce((sum, m) => sum + m.income, 0) / months.length : 0;
    const avgFixedExpenses = months.length > 0 ? months.reduce((sum, m) => sum + m.fixedExpenses, 0) / months.length : 0;
    const avgVariableExpenses = months.length > 0 ? months.reduce((sum, m) => sum + m.variableExpenses, 0) / months.length : 0;

    const savingsCapacity = Math.max(0, avgIncome - avgFixedExpenses - avgVariableExpenses);

    // Suggestions d'économies
    const suggestions: Array<{ category: string; currentAmount: number; potentialSaving: number; message: string }> = [];

    // Analyse les catégories variables pour suggestions
    const categoryTotals: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type === 'debit' || tx.amount < 0) {
        categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + Math.abs(tx.amount);
      }
    }

    const monthCount = Math.max(1, Object.keys(monthlyData).length);
    for (const [category, total] of Object.entries(categoryTotals)) {
      const monthlyAvg = total / monthCount;
      if (monthlyAvg > 100 && !fixedCategories.some((c) => category.toLowerCase().includes(c))) {
        suggestions.push({
          category,
          currentAmount: Math.round(monthlyAvg),
          potentialSaving: Math.round(monthlyAvg * 0.2),
          message: `En réduisant tes dépenses en ${category} de 20%, tu économiserais ${Math.round(monthlyAvg * 0.2)}€/mois.`,
        });
      }
    }

    res.json({
      averageIncome: Math.round(avgIncome),
      averageFixedExpenses: Math.round(avgFixedExpenses),
      averageVariableExpenses: Math.round(avgVariableExpenses),
      savingsCapacity: Math.round(savingsCapacity),
      suggestions: suggestions.sort((a, b) => b.potentialSaving - a.potentialSaving).slice(0, 5),
    });
  } catch (error) {
    console.error('Erreur GET /savings/capacity:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// ============ CRUD ASSETS ============

/**
 * GET /api/assets
 * Liste les actifs d'un utilisateur
 */
router.get('/assets', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;
    const assetType = req.query.assetType as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Retourne les fake data pour la démo
    if (USE_FAKE_DATA) {
      console.log('[Savings API] Returning FAKE assets data for demo');
      const filteredAssets = assetType
        ? FAKE_ASSETS.filter(a => a.assetType === assetType)
        : FAKE_ASSETS;
      return res.json({ assets: filteredAssets });
    }

    const where: { userId: string; assetType?: string } = { userId };
    if (assetType) {
      where.assetType = assetType;
    }

    const assets = await prisma.asset.findMany({
      where,
      orderBy: [{ assetType: 'asc' }, { amount: 'desc' }],
    });

    res.json({
      assets: assets.map((a) => ({
        ...a,
        amount: Number(a.amount),
      })),
    });
  } catch (error) {
    console.error('Erreur GET /assets:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * POST /api/assets
 * Crée un nouvel actif
 */
router.post('/assets', async (req: Request, res: Response) => {
  try {
    const { userId, assetType, name, amount, currency, acquisitionDate, notes } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    if (!assetType || !['savings', 'stocks', 'crypto', 'real_estate', 'other'].includes(assetType)) {
      return res.status(400).json({ error: 'assetType invalide' });
    }

    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'name requis' });
    }

    if (amount === undefined || isNaN(Number(amount)) || Number(amount) < 0) {
      return res.status(400).json({ error: 'amount doit être un nombre positif' });
    }

    const asset = await prisma.asset.create({
      data: {
        userId,
        assetType,
        name: name.trim(),
        amount: new Decimal(amount),
        currency: currency || 'EUR',
        acquisitionDate: acquisitionDate ? new Date(acquisitionDate) : null,
        notes: notes?.trim() || null,
      },
    });

    res.status(201).json({
      success: true,
      asset: {
        ...asset,
        amount: Number(asset.amount),
      },
    });
  } catch (error) {
    console.error('Erreur POST /assets:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * PUT /api/assets/:id
 * Modifie un actif
 */
router.put('/assets/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, amount, acquisitionDate, notes } = req.body;

    const existing = await prisma.asset.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Actif non trouvé' });
    }

    const updateData: any = {};
    if (name) updateData.name = name.trim();
    if (amount !== undefined && !isNaN(Number(amount))) {
      updateData.amount = new Decimal(amount);
    }
    if (acquisitionDate !== undefined) {
      updateData.acquisitionDate = acquisitionDate ? new Date(acquisitionDate) : null;
    }
    if (notes !== undefined) {
      updateData.notes = notes?.trim() || null;
    }

    const asset = await prisma.asset.update({
      where: { id },
      data: updateData,
    });

    res.json({
      success: true,
      asset: {
        ...asset,
        amount: Number(asset.amount),
      },
    });
  } catch (error) {
    console.error('Erreur PUT /assets/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * DELETE /api/assets/:id
 * Supprime un actif
 */
router.delete('/assets/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const existing = await prisma.asset.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Actif non trouvé' });
    }

    await prisma.asset.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Actif supprimé',
    });
  } catch (error) {
    console.error('Erreur DELETE /assets/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * POST /api/savings/recommendations/:id/dismiss
 * Masque une recommandation
 */
router.post('/recommendations/:id/dismiss', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.savingsRecommendation.update({
      where: { id },
      data: {
        isDismissed: true,
        dismissedAt: new Date(),
      },
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Erreur POST /savings/recommendations/:id/dismiss:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
