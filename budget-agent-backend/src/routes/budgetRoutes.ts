import { Router, Request, Response } from 'express';
import { budgetService } from '../services/budgetService';
import { Period } from '../models/types';

const router = Router();

/**
 * POST /budget
 * Crée ou met à jour un budget pour une catégorie
 *
 * Body: { userId, category, amountMonthly }
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { userId, category, amountMonthly } = req.body;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    if (!category || typeof category !== 'string') {
      return res.status(400).json({ error: 'category est requis' });
    }

    if (typeof amountMonthly !== 'number' || amountMonthly <= 0) {
      return res.status(400).json({
        error: 'amountMonthly doit être un nombre positif',
      });
    }

    const budget = await budgetService.upsertBudget({
      userId,
      category,
      amountMonthly,
    });

    return res.status(201).json(budget);
  } catch (error) {
    console.error('Erreur POST /budget:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * GET /budget
 * Liste tous les budgets d'un utilisateur
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    const budgets = await budgetService.getBudgets(userId);
    return res.json({ budgets });
  } catch (error) {
    console.error('Erreur GET /budget:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * GET /budget/status
 * Retourne le statut d'un budget (dépenses vs budget alloué)
 *
 * Query params:
 * - userId (required)
 * - category (required)
 * - period (optional)
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    const { userId, category, period = 'this_month' } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    if (!category || typeof category !== 'string') {
      return res.status(400).json({ error: 'category est requis' });
    }

    const status = await budgetService.getBudgetStatus(
      userId,
      category,
      period as Period
    );

    if (!status) {
      return res.status(404).json({
        error: `Aucun budget trouvé pour la catégorie "${category}"`,
      });
    }

    return res.json(status);
  } catch (error) {
    console.error('Erreur GET /budget/status:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * GET /budget/status/all
 * Retourne le statut de tous les budgets d'un utilisateur
 */
router.get('/status/all', async (req: Request, res: Response) => {
  try {
    const { userId, period = 'this_month' } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    const statuses = await budgetService.getAllBudgetStatuses(
      userId,
      period as Period
    );

    return res.json({ budgetStatuses: statuses });
  } catch (error) {
    console.error('Erreur GET /budget/status/all:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * DELETE /budget/:category
 * Supprime un budget
 */
router.delete('/:category', async (req: Request, res: Response) => {
  try {
    const { category } = req.params;
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    await budgetService.deleteBudget(userId, category);
    return res.json({ message: `Budget "${category}" supprimé` });
  } catch (error: any) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Budget non trouvé' });
    }
    console.error('Erreur DELETE /budget:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

export default router;
