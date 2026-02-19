import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { forecastService } from '../services/forecastService';
import { Period } from '../models/types';
import { convertAmount } from '../utils/currency';

const router = Router();
const prisma = new PrismaClient();

/**
 * Récupère la devise préférée d'un utilisateur
 */
async function getUserCurrency(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { currency: true },
  });
  return user?.currency || 'EUR';
}

/**
 * GET /forecast/cashflow
 * Retourne une projection de cashflow pour la fin de période
 *
 * Query params:
 * - userId (required)
 * - period (optional): "this_month" | "last_month" | "last_3_months" | "this_year"
 */
router.get('/cashflow', async (req: Request, res: Response) => {
  try {
    const { userId, period = 'this_month' } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    const forecast = await forecastService.getCashflowForecast(
      userId,
      period as Period
    );

    return res.json(forecast);
  } catch (error) {
    console.error('Erreur GET /forecast/cashflow:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * GET /forecast/enhanced
 * Retourne une projection enrichie avec les transactions récurrentes
 */
router.get('/enhanced', async (req: Request, res: Response) => {
  try {
    const { userId, period = 'this_month' } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    const forecast = await forecastService.getEnhancedForecast(
      userId,
      period as Period
    );

    return res.json(forecast);
  } catch (error) {
    console.error('Erreur GET /forecast/enhanced:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * GET /forecast/month-end
 * Retourne une projection du solde NET DU MOIS en fin de mois
 * basée sur les dépenses moyennes journalières
 *
 * IMPORTANT: On projette le "solde du mois" (revenus - dépenses du mois),
 * PAS le solde cumulé total de tous les temps.
 */
router.get('/month-end', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    const targetCurrency = await getUserCurrency(userId);
    const now = new Date();
    const dayOfMonth = now.getDate();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysRemaining = daysInMonth - dayOfMonth;

    // Début du mois
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    monthStart.setHours(0, 0, 0, 0);

    // Récupère toutes les transactions du mois en cours
    const thisMonthTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: {
          gte: monthStart,
          lte: now,
        },
      },
    });

    // Calcule les dépenses et revenus du mois jusqu'à maintenant
    let thisMonthExpenses = 0;
    let thisMonthIncome = 0;

    for (const tx of thisMonthTransactions) {
      const originalCurrency = (tx as any).originalCurrency || 'EUR';
      const amount = await convertAmount(Math.abs(tx.amount), originalCurrency, targetCurrency);

      if (tx.type === 'credit' || tx.amount > 0) {
        thisMonthIncome += amount;
      } else {
        thisMonthExpenses += amount;
      }
    }

    // Solde NET du mois actuel (ce qui est affiché dans le dashboard)
    const currentMonthBalance = thisMonthIncome - thisMonthExpenses;

    // Si c'est le dernier jour du mois
    if (daysRemaining === 0) {
      return res.json({
        projectedBalance: Math.round(currentMonthBalance * 100) / 100,
        currentBalance: Math.round(currentMonthBalance * 100) / 100,
        projectedExpenses: 0,
        expectedIncome: 0,
        avgDailyExpenses: 0,
        daysRemaining: 0,
        daysElapsed: dayOfMonth,
        confidence: 'high',
        currency: targetCurrency,
        message: 'Dernier jour du mois - solde final',
      });
    }

    // Pas assez de données (moins de 3 jours)
    if (dayOfMonth < 3) {
      return res.json({
        projectedBalance: null,
        currentBalance: Math.round(currentMonthBalance * 100) / 100,
        projectedExpenses: null,
        expectedIncome: null,
        avgDailyExpenses: null,
        daysRemaining,
        daysElapsed: dayOfMonth,
        confidence: 'none',
        currency: targetCurrency,
        message: 'Pas encore assez de données pour projeter',
      });
    }

    // Calcule la moyenne des dépenses par jour (seulement les jours écoulés)
    const avgDailyExpenses = thisMonthExpenses / dayOfMonth;

    // Projette les dépenses restantes pour le reste du mois
    const projectedRemainingExpenses = avgDailyExpenses * daysRemaining;

    // Pour les revenus attendus, on simplifie : on ne rajoute pas de revenus automatiquement
    // car le salaire est généralement déjà reçu en début de mois
    // Si besoin, on pourrait détecter les revenus récurrents qui arrivent après aujourd'hui
    const expectedIncome = 0;

    // PROJECTION FINALE du solde du mois :
    // Solde actuel du mois - dépenses projetées restantes + revenus attendus
    const projectedMonthBalance = currentMonthBalance - projectedRemainingExpenses + expectedIncome;

    // Détermine le niveau de confiance
    let confidence: 'low' | 'medium' | 'high' = 'medium';
    if (dayOfMonth < 10) {
      confidence = 'low';
    } else if (dayOfMonth > 20) {
      confidence = 'high';
    }

    // Debug log
    console.log('=== PROJECTION FIN DE MOIS ===');
    console.log('thisMonthIncome:', thisMonthIncome);
    console.log('thisMonthExpenses:', thisMonthExpenses);
    console.log('currentMonthBalance (revenus - dépenses):', currentMonthBalance);
    console.log('dayOfMonth:', dayOfMonth, '| daysRemaining:', daysRemaining);
    console.log('avgDailyExpenses:', avgDailyExpenses);
    console.log('projectedRemainingExpenses:', projectedRemainingExpenses);
    console.log('projectedMonthBalance:', projectedMonthBalance);
    console.log('==============================');

    res.json({
      projectedBalance: Math.round(projectedMonthBalance * 100) / 100,
      currentBalance: Math.round(currentMonthBalance * 100) / 100,
      projectedExpenses: Math.round(projectedRemainingExpenses * 100) / 100,
      expectedIncome: Math.round(expectedIncome * 100) / 100,
      avgDailyExpenses: Math.round(avgDailyExpenses * 100) / 100,
      thisMonthIncome: Math.round(thisMonthIncome * 100) / 100,
      thisMonthExpenses: Math.round(thisMonthExpenses * 100) / 100,
      daysRemaining,
      daysElapsed: dayOfMonth,
      confidence,
      currency: targetCurrency,
      message: confidence === 'low'
        ? 'Projection approximative (peu de données)'
        : confidence === 'high'
        ? 'Projection fiable'
        : 'Projection basée sur tes dépenses moyennes',
    });
  } catch (error) {
    console.error('Erreur GET /forecast/month-end:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
