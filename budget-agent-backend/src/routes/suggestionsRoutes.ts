import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

interface Suggestion {
  id: string;
  text: string;
  icon: string;
  type: 'neutral' | 'warning' | 'opportunity';
  priority: number; // 1-10, plus élevé = plus important
  context?: string; // Contexte additionnel pour le frontend
}

/**
 * GET /api/suggestions
 * Retourne 2-3 suggestions contextuelles basées sur la situation financière
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const daysInMonth = endOfMonth.getDate();
    const currentDay = now.getDate();
    const daysRemaining = daysInMonth - currentDay;

    // Récupère les transactions du mois
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startOfMonth, lte: endOfMonth },
      },
      orderBy: { date: 'desc' },
    });

    // Contexte temporel
    const hour = now.getHours();
    const dayOfWeek = now.getDay(); // 0 = dimanche
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const isMorning = hour >= 6 && hour < 12;
    const isEvening = hour >= 18 && hour < 22;
    const isNight = hour >= 22 || hour < 6;

    // Si pas de transactions, suggestions d'import
    if (transactions.length === 0) {
      return res.json({
        suggestions: [
          {
            id: 'import-transactions',
            text: 'Importer mes transactions',
            icon: '📥',
            type: 'neutral',
            priority: 10,
          },
          {
            id: 'connect-bank',
            text: 'Connecter ma banque',
            icon: '🏦',
            type: 'neutral',
            priority: 9,
          },
        ],
      });
    }

    // Calcule les stats du mois
    let income = 0;
    let expenses = 0;
    let lastTransactionDate: Date | null = null;

    for (const tx of transactions) {
      if (tx.type === 'credit' || tx.amount > 0) {
        income += Math.abs(tx.amount);
      } else {
        expenses += Math.abs(tx.amount);
      }
      if (!lastTransactionDate) {
        lastTransactionDate = new Date(tx.date);
      }
    }

    const net = income - expenses;

    // Récupère la moyenne des mois précédents
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    const previousTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: threeMonthsAgo, lte: lastMonthEnd },
      },
    });

    let previousNet = 0;
    for (const tx of previousTransactions) {
      if (tx.type === 'credit' || tx.amount > 0) {
        previousNet += Math.abs(tx.amount);
      } else {
        previousNet -= Math.abs(tx.amount);
      }
    }
    const avgPreviousNet = previousTransactions.length > 0 ? previousNet / 3 : 0;

    // Vérifie s'il y a une grosse dépense récente
    const recentLargeExpense = transactions.find((tx) => {
      const isExpense = tx.type === 'debit' || tx.amount < 0;
      const isLarge = Math.abs(tx.amount) > Math.abs(net) * 0.2;
      const isRecent = new Date(tx.date) > new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return isExpense && isLarge && isRecent;
    });

    // Calcule le nombre de jours depuis la dernière transaction
    const daysSinceLastTransaction = lastTransactionDate
      ? Math.floor((now.getTime() - lastTransactionDate.getTime()) / (1000 * 60 * 60 * 24))
      : 999;

    // Analyse des catégories de dépenses
    const categoryExpenses: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type === 'debit' || tx.amount < 0) {
        const cat = tx.category || 'autres';
        categoryExpenses[cat] = (categoryExpenses[cat] || 0) + Math.abs(tx.amount);
      }
    }

    // Top catégorie de dépenses
    let topCategory = '';
    let topCategoryAmount = 0;
    for (const [cat, amount] of Object.entries(categoryExpenses)) {
      if (amount > topCategoryAmount) {
        topCategory = cat;
        topCategoryAmount = amount;
      }
    }

    // Génère les suggestions basées sur le contexte
    const allSuggestions: Suggestion[] = [];

    // === RÈGLES CRITIQUES (Priorité 10) ===

    // Solde négatif
    if (net < 0) {
      allSuggestions.push({
        id: 'reduce-expenses',
        text: 'Comment réduire mes dépenses ?',
        icon: '💸',
        type: 'warning',
        priority: 10,
        context: `Solde négatif de ${Math.abs(Math.round(net))}€`,
      });
      allSuggestions.push({
        id: 'cut-categories',
        text: 'Quelles catégories je peux couper ?',
        icon: '✂️',
        type: 'warning',
        priority: 9,
      });
    }

    // === RÈGLES DE FIN DE MOIS (Priorité 8-9) ===

    // Fin de mois (J-5 ou moins)
    if (daysRemaining <= 5) {
      allSuggestions.push({
        id: 'finish-month',
        text: 'Comment je finis le mois ?',
        icon: '📅',
        type: 'neutral',
        priority: 9,
        context: `${daysRemaining} jour${daysRemaining > 1 ? 's' : ''} restant${daysRemaining > 1 ? 's' : ''}`,
      });
      if (net > 0) {
        allSuggestions.push({
          id: 'daily-budget',
          text: `Combien par jour jusqu'à la fin du mois ?`,
          icon: '📊',
          type: 'neutral',
          priority: 8,
          context: `~${Math.round(net / Math.max(daysRemaining, 1))}€/jour disponible`,
        });
      }
    }

    // === RÈGLES D'OPPORTUNITÉ (Priorité 7-8) ===

    // Bon mois (>15% au-dessus de la moyenne)
    if (avgPreviousNet > 0 && net > avgPreviousNet * 1.15) {
      allSuggestions.push({
        id: 'save-extra',
        text: 'Combien puis-je mettre de côté ce mois ?',
        icon: '💰',
        type: 'opportunity',
        priority: 8,
        context: 'Mois au-dessus de la moyenne',
      });
      allSuggestions.push({
        id: 'use-surplus',
        text: 'Que faire de cette marge supplémentaire ?',
        icon: '🎁',
        type: 'opportunity',
        priority: 7,
      });
    }

    // === RÈGLES CONTEXTUELLES (Priorité 6-7) ===

    // Grosse dépense récente
    if (recentLargeExpense) {
      allSuggestions.push({
        id: 'afford-more',
        text: 'Puis-je me permettre une autre grosse dépense ?',
        icon: '🤔',
        type: 'neutral',
        priority: 7,
        context: `Dernière grosse dépense: ${Math.abs(recentLargeExpense.amount).toLocaleString('fr-FR')}€`,
      });
    }

    // Week-end + suggestions loisirs
    if (isWeekend && topCategory) {
      allSuggestions.push({
        id: 'weekend-budget',
        text: 'Quel est mon budget sorties ce week-end ?',
        icon: '🎉',
        type: 'neutral',
        priority: 7,
        context: 'Bon week-end !',
      });
    }

    // Suggestion matinale (check quotidien)
    if (isMorning && !isWeekend) {
      allSuggestions.push({
        id: 'morning-check',
        text: 'Résumé de ma situation financière',
        icon: '☀️',
        type: 'neutral',
        priority: 6,
        context: 'Point du matin',
      });
    }

    // Suggestion de soirée (planning du lendemain)
    if (isEvening) {
      allSuggestions.push({
        id: 'tomorrow-plan',
        text: 'Mes dépenses prévues pour demain ?',
        icon: '🌙',
        type: 'neutral',
        priority: 5,
      });
    }

    // === RÈGLES DE MAINTENANCE (Priorité 5-6) ===

    // Pas de transaction depuis 5+ jours
    if (daysSinceLastTransaction >= 5) {
      allSuggestions.push({
        id: 'import-recent',
        text: 'Synchroniser mes dernières transactions',
        icon: '🔄',
        type: 'neutral',
        priority: 6,
        context: `${daysSinceLastTransaction} jours sans transaction`,
      });
    }

    // Analyse de la catégorie principale
    if (topCategory && topCategoryAmount > expenses * 0.3) {
      const categoryLabel = topCategory.charAt(0).toUpperCase() + topCategory.slice(1);
      allSuggestions.push({
        id: 'top-category-analysis',
        text: `Détails de mes dépenses ${categoryLabel}`,
        icon: '🏷️',
        type: 'neutral',
        priority: 5,
        context: `${Math.round(topCategoryAmount)}€ ce mois`,
      });
    }

    // === SUGGESTIONS PAR DÉFAUT (Priorité 3-4) ===

    allSuggestions.push({
      id: 'where-money-goes',
      text: 'Où part mon argent ce mois-ci ?',
      icon: '💸',
      type: 'neutral',
      priority: 4,
    });

    allSuggestions.push({
      id: 'monthly-savings',
      text: 'Combien puis-je épargner ce mois ?',
      icon: '💰',
      type: 'neutral',
      priority: 3,
    });

    allSuggestions.push({
      id: 'budget-status',
      text: 'État de mes budgets',
      icon: '📋',
      type: 'neutral',
      priority: 3,
    });

    // Trie par priorité et prend les 3 premiers (en évitant les doublons)
    const seenIds = new Set<string>();
    const suggestions = allSuggestions
      .sort((a, b) => b.priority - a.priority)
      .filter((s) => {
        if (seenIds.has(s.id)) return false;
        seenIds.add(s.id);
        return true;
      })
      .slice(0, 3);

    // Retourne les suggestions avec contexte enrichi
    res.json({
      suggestions,
      context: {
        net: Math.round(net * 100) / 100,
        income: Math.round(income * 100) / 100,
        expenses: Math.round(expenses * 100) / 100,
        daysRemaining,
        daysSinceLastTransaction,
        hasLargeRecentExpense: !!recentLargeExpense,
        topCategory,
        topCategoryAmount: Math.round(topCategoryAmount * 100) / 100,
        timeContext: {
          isWeekend,
          isMorning,
          isEvening,
          isNight,
        },
      },
    });
  } catch (error) {
    console.error('Erreur GET /suggestions:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
