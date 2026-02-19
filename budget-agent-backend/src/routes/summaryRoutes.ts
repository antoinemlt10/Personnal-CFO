import { Router, Request, Response } from 'express';
import { summaryService } from '../services/summaryService';
import { forecastService } from '../services/forecastService';
import { Period } from '../models/types';

const router = Router();

// ==========================================
// FAKE DATA FOR DEMO - Février 2026
// ==========================================
const USE_FAKE_DATA = true;

const FAKE_SUMMARY = {
  period: 'this_month',
  totalIncome: 3450,
  totalExpenses: 2956.11,
  netBalance: 493.89,
  netSavings: 493.89,
  savingsRate: 14.3,
  categoryBreakdown: [
    { category: 'loyer', total: 1035, percentage: 35 },
    { category: 'courses', total: 491.10, percentage: 17 },
    { category: 'shopping', total: 252.29, percentage: 9 },
    { category: 'transport', total: 227.20, percentage: 8 },
    { category: 'restaurants', total: 220.80, percentage: 7 },
    { category: 'factures', total: 216.28, percentage: 7 },
  ],
  topCategories: [
    { category: 'loyer', amount: 1035, percentage: 35.0, icon: '🏠', color: '#6366F1' },
    { category: 'courses', amount: 491.10, percentage: 16.6, icon: '🛒', color: '#10B981' },
    { category: 'shopping', amount: 252.29, percentage: 8.5, icon: '🛍️', color: '#F97316' },
    { category: 'transport', amount: 227.20, percentage: 7.7, icon: '🚗', color: '#3B82F6' },
    { category: 'restaurants', amount: 220.80, percentage: 7.5, icon: '🍽️', color: '#F59E0B' },
    { category: 'factures', amount: 216.28, percentage: 7.3, icon: '📄', color: '#8B5CF6' },
  ],
  transactionCount: 55,
  avgTransactionAmount: -53.75,
  comparedToLastMonth: {
    income: 5.2,
    expenses: -3.8,
    savings: 12.5,
  },
};

const FAKE_CATEGORIES = [
  'loyer', 'courses', 'restaurants', 'transport', 'factures',
  'abonnements', 'shopping', 'sante', 'loisirs', 'autres', 'salaire'
];

/**
 * GET /summary
 * Retourne le résumé financier global pour un utilisateur et une période
 *
 * Query params:
 * - userId (required): ID de l'utilisateur
 * - period (optional): "this_month" | "last_month" | "last_3_months" | "this_year"
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { userId, period = 'this_month' } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({
        error: 'userId est requis',
      });
    }

    // FAKE DATA MODE
    if (USE_FAKE_DATA) {
      console.log('[Summary API] Returning FAKE summary data for demo');
      return res.json(FAKE_SUMMARY);
    }

    const summary = await summaryService.getSummary(userId, period as Period);
    return res.json(summary);
  } catch (error) {
    console.error('Erreur GET /summary:', error);
    return res.status(500).json({
      error: 'Erreur interne du serveur',
    });
  }
});

/**
 * GET /summary/category
 * Retourne le détail des dépenses pour une catégorie spécifique
 *
 * Query params:
 * - userId (required)
 * - category (required)
 * - period (optional)
 */
router.get('/category', async (req: Request, res: Response) => {
  try {
    const { userId, category, period = 'this_month' } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    if (!category || typeof category !== 'string') {
      return res.status(400).json({ error: 'category est requis' });
    }

    const summary = await summaryService.getCategorySummary(
      userId,
      category,
      period as Period
    );

    return res.json(summary);
  } catch (error) {
    console.error('Erreur GET /summary/category:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * GET /summary/categories
 * Liste toutes les catégories utilisées par un utilisateur
 */
router.get('/categories', async (req: Request, res: Response) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    // FAKE DATA MODE
    if (USE_FAKE_DATA) {
      console.log('[Summary API] Returning FAKE categories for demo');
      return res.json({ categories: FAKE_CATEGORIES });
    }

    const categories = await summaryService.getCategories(userId);
    return res.json({ categories });
  } catch (error) {
    console.error('Erreur GET /summary/categories:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

export default router;
