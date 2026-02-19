import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { convertAmount } from '../utils/currency';

const router = Router();
const prisma = new PrismaClient();

// ==========================================
// FAKE DATA FOR DEMO - Février 2026
// ==========================================
const USE_FAKE_DATA = true;

const FAKE_BALANCE_HISTORY = [
  { month: '2025-09', income: 3100, expenses: 2800, net: 300 },
  { month: '2025-10', income: 3200, expenses: 2950, net: 250 },
  { month: '2025-11', income: 3200, expenses: 2700, net: 500 },
  { month: '2025-12', income: 3500, expenses: 3200, net: 300 },
  { month: '2026-01', income: 3200, expenses: 2850, net: 350 },
  { month: '2026-02', income: 3450, expenses: 2956, net: 494 },
];

const FAKE_CATEGORIES_ANALYTICS = [
  { category: 'loyer', total: 1035, percentage: 35 },
  { category: 'courses', total: 491.10, percentage: 17 },
  { category: 'shopping', total: 252.29, percentage: 9 },
  { category: 'transport', total: 227.20, percentage: 8 },
  { category: 'restaurants', total: 220.80, percentage: 7 },
  { category: 'factures', total: 216.28, percentage: 7 },
];

const FAKE_SPARKLINE = [
  { date: '2026-01-27', balance: 12500 },
  { date: '2026-01-28', balance: 12450 },
  { date: '2026-01-29', balance: 12380 },
  { date: '2026-01-30', balance: 12320 },
  { date: '2026-01-31', balance: 12280 },
  { date: '2026-02-01', balance: 15480 },
  { date: '2026-02-02', balance: 15350 },
];

const FAKE_MONTH_COMPARISON = {
  thisMonth: 494,
  lastMonth: 350,
  percentChange: 41,
};

const FAKE_INSIGHTS = [
  { icon: '📈', message: 'Ton solde a augmenté de 41% par rapport au mois dernier', type: 'positive' as const },
  { icon: '✅', message: 'Tu as réduit tes dépenses Restaurants de 15%', type: 'positive' as const },
  { icon: '⚠️', message: 'Tes dépenses en Shopping ont augmenté de 28% ce mois-ci', type: 'negative' as const },
  { icon: '💡', message: 'Si tu continues comme ça, tu économiseras ~700€ ce mois', type: 'positive' as const },
  { icon: '🔍', message: 'Loyer est ta plus grosse catégorie de dépenses avec 1035€', type: 'neutral' as const },
];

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

// GET /api/analytics/balance-history - Historique du solde net par mois
router.get('/balance-history', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;
    const months = parseInt(req.query.months as string) || 6;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // FAKE DATA MODE
    if (USE_FAKE_DATA) {
      console.log('[Analytics API] Returning FAKE balance history for demo');
      const nets = FAKE_BALANCE_HISTORY.map(m => m.net);
      return res.json({
        balanceHistory: FAKE_BALANCE_HISTORY,
        stats: {
          avgBalance: Math.round(nets.reduce((a, b) => a + b, 0) / nets.length),
          bestMonth: { month: '2026-02', net: 494 },
          worstMonth: { month: '2025-10', net: 250 },
        },
        currency: 'EUR',
      });
    }

    // Récupère la devise préférée de l'utilisateur
    const targetCurrency = await getUserCurrency(userId);

    // Calcule la date de début (X mois en arrière)
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months + 1);
    startDate.setDate(1);
    startDate.setHours(0, 0, 0, 0);

    // Récupère toutes les transactions de la période
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: {
          gte: startDate,
        },
      },
      orderBy: {
        date: 'asc',
      },
    });

    // Groupe les transactions par mois et calcule le solde net
    const monthlyData: Record<string, { income: number; expenses: number }> = {};

    // Initialise tous les mois de la période (même sans données)
    for (let i = 0; i < months; i++) {
      const d = new Date();
      d.setMonth(d.getMonth() - months + 1 + i);
      const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyData[monthKey] = { income: 0, expenses: 0 };
    }

    // Agrège les transactions par mois avec conversion de devise
    for (const tx of transactions) {
      const date = new Date(tx.date);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = { income: 0, expenses: 0 };
      }

      // Convertir le montant dans la devise cible
      const originalCurrency = (tx as any).originalCurrency || 'EUR';
      const convertedAmount = await convertAmount(
        Math.abs(tx.amount),
        originalCurrency,
        targetCurrency
      );

      if (tx.type === 'credit' || tx.amount > 0) {
        monthlyData[monthKey].income += convertedAmount;
      } else {
        monthlyData[monthKey].expenses += convertedAmount;
      }
    }

    // Formate le résultat
    const balanceHistory = Object.entries(monthlyData)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({
        month,
        income: Math.round(data.income * 100) / 100,
        expenses: Math.round(data.expenses * 100) / 100,
        net: Math.round((data.income - data.expenses) * 100) / 100,
      }));

    // Calcule les statistiques
    const nets = balanceHistory.map((m) => m.net);
    const avgBalance = nets.length > 0 ? Math.round((nets.reduce((a, b) => a + b, 0) / nets.length) * 100) / 100 : 0;
    const bestMonth = balanceHistory.reduce((best, curr) => (curr.net > best.net ? curr : best), balanceHistory[0]);
    const worstMonth = balanceHistory.reduce((worst, curr) => (curr.net < worst.net ? curr : worst), balanceHistory[0]);

    res.json({
      balanceHistory,
      stats: {
        avgBalance,
        bestMonth: bestMonth ? { month: bestMonth.month, net: bestMonth.net } : null,
        worstMonth: worstMonth ? { month: worstMonth.month, net: worstMonth.net } : null,
      },
      currency: targetCurrency, // Ajoute la devise pour le frontend
    });
  } catch (error) {
    console.error('Erreur GET /analytics/balance-history:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/analytics/categories - Top catégories de dépenses
router.get('/categories', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;
    const period = (req.query.period as string) || 'this_month';

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // FAKE DATA MODE
    if (USE_FAKE_DATA) {
      console.log('[Analytics API] Returning FAKE categories for demo');
      return res.json({
        categories: FAKE_CATEGORIES_ANALYTICS,
        totalExpenses: 2956.11,
        period,
        currency: 'EUR',
      });
    }

    // Récupère la devise préférée de l'utilisateur
    const targetCurrency = await getUserCurrency(userId);

    // Calcule les dates selon la période
    const now = new Date();
    let startDate: Date;
    let endDate: Date = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    if (period === 'this_month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (period === 'last_month') {
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
    } else {
      // Par défaut : mois en cours
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    // Récupère les dépenses (transactions négatives / débits)
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: {
          gte: startDate,
          lte: endDate,
        },
        OR: [{ type: 'debit' }, { amount: { lt: 0 } }],
      },
    });

    // Agrège par catégorie avec conversion de devise
    const categoryTotals: Record<string, number> = {};

    for (const tx of transactions) {
      const cat = tx.category || 'autres';
      if (!categoryTotals[cat]) {
        categoryTotals[cat] = 0;
      }

      // Convertir le montant dans la devise cible
      const originalCurrency = (tx as any).originalCurrency || 'EUR';
      const convertedAmount = await convertAmount(
        Math.abs(tx.amount),
        originalCurrency,
        targetCurrency
      );

      categoryTotals[cat] += convertedAmount;
    }

    // Trie et prend le top 6
    const categories = Object.entries(categoryTotals)
      .map(([category, total]) => ({
        category,
        total: Math.round(total * 100) / 100,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);

    // Calcule les pourcentages
    const totalExpenses = categories.reduce((sum, cat) => sum + cat.total, 0);
    const categoriesWithPercentage = categories.map((cat) => ({
      ...cat,
      percentage: totalExpenses > 0 ? Math.round((cat.total / totalExpenses) * 100) : 0,
    }));

    res.json({
      categories: categoriesWithPercentage,
      totalExpenses: Math.round(totalExpenses * 100) / 100,
      period,
      currency: targetCurrency, // Ajoute la devise pour le frontend
    });
  } catch (error) {
    console.error('Erreur GET /analytics/categories:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/analytics/sparkline - Évolution du solde sur les X derniers jours
router.get('/sparkline', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;
    const days = parseInt(req.query.days as string) || 7;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // FAKE DATA MODE
    if (USE_FAKE_DATA) {
      console.log('[Analytics API] Returning FAKE sparkline for demo');
      return res.json({
        sparkline: FAKE_SPARKLINE,
        trend: 'positive',
        trendValue: 2850,
        currency: 'EUR',
      });
    }

    // Récupère la devise préférée de l'utilisateur
    const targetCurrency = await getUserCurrency(userId);

    // Calcule les dates
    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days + 1);
    startDate.setHours(0, 0, 0, 0);

    // Récupère toutes les transactions de la période
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: { date: 'asc' },
    });

    // Calcule le solde cumulé de début de période
    // (toutes les transactions avant startDate)
    const previousTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { lt: startDate },
      },
    });

    let runningBalance = 0;
    for (const tx of previousTransactions) {
      const originalCurrency = (tx as any).originalCurrency || 'EUR';
      const convertedAmount = await convertAmount(
        Math.abs(tx.amount),
        originalCurrency,
        targetCurrency
      );
      if (tx.type === 'credit' || tx.amount > 0) {
        runningBalance += convertedAmount;
      } else {
        runningBalance -= convertedAmount;
      }
    }

    // Crée un tableau pour chaque jour
    const sparkline: { date: string; balance: number }[] = [];
    const dailyBalances: Record<string, number> = {};

    // Initialise tous les jours avec le solde courant
    for (let i = 0; i < days; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      const dateKey = d.toISOString().split('T')[0];
      dailyBalances[dateKey] = 0;
    }

    // Agrège les transactions par jour
    for (const tx of transactions) {
      const dateKey = new Date(tx.date).toISOString().split('T')[0];
      if (dailyBalances[dateKey] !== undefined) {
        const originalCurrency = (tx as any).originalCurrency || 'EUR';
        const convertedAmount = await convertAmount(
          Math.abs(tx.amount),
          originalCurrency,
          targetCurrency
        );
        if (tx.type === 'credit' || tx.amount > 0) {
          dailyBalances[dateKey] += convertedAmount;
        } else {
          dailyBalances[dateKey] -= convertedAmount;
        }
      }
    }

    // Calcule le solde cumulé pour chaque jour
    const sortedDates = Object.keys(dailyBalances).sort();
    for (const dateKey of sortedDates) {
      runningBalance += dailyBalances[dateKey];
      sparkline.push({
        date: dateKey,
        balance: Math.round(runningBalance * 100) / 100,
      });
    }

    // Calcule la tendance (positif si dernier jour > premier jour)
    const trend = sparkline.length >= 2
      ? sparkline[sparkline.length - 1].balance - sparkline[0].balance
      : 0;

    res.json({
      sparkline,
      trend: trend >= 0 ? 'positive' : 'negative',
      trendValue: Math.round(trend * 100) / 100,
      currency: targetCurrency,
    });
  } catch (error) {
    console.error('Erreur GET /analytics/sparkline:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/analytics/month-comparison - Comparaison avec le mois dernier
router.get('/month-comparison', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // FAKE DATA MODE
    if (USE_FAKE_DATA) {
      console.log('[Analytics API] Returning FAKE month comparison for demo');
      return res.json({
        ...FAKE_MONTH_COMPARISON,
        currency: 'EUR',
      });
    }

    const targetCurrency = await getUserCurrency(userId);
    const now = new Date();

    // Mois en cours
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // Mois dernier
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    // Fonction pour calculer le solde d'une période
    async function calculatePeriodBalance(start: Date, end: Date): Promise<number> {
      const transactions = await prisma.transaction.findMany({
        where: {
          userId,
          date: { gte: start, lte: end },
        },
      });

      let balance = 0;
      for (const tx of transactions) {
        const originalCurrency = (tx as any).originalCurrency || 'EUR';
        const convertedAmount = await convertAmount(
          Math.abs(tx.amount),
          originalCurrency,
          targetCurrency
        );
        if (tx.type === 'credit' || tx.amount > 0) {
          balance += convertedAmount;
        } else {
          balance -= convertedAmount;
        }
      }
      return balance;
    }

    const thisMonthBalance = await calculatePeriodBalance(thisMonthStart, thisMonthEnd);
    const lastMonthBalance = await calculatePeriodBalance(lastMonthStart, lastMonthEnd);

    // Calcule le pourcentage de changement
    let percentChange = 0;
    if (lastMonthBalance !== 0) {
      percentChange = ((thisMonthBalance - lastMonthBalance) / Math.abs(lastMonthBalance)) * 100;
    } else if (thisMonthBalance > 0) {
      percentChange = 100;
    } else if (thisMonthBalance < 0) {
      percentChange = -100;
    }

    res.json({
      thisMonth: Math.round(thisMonthBalance * 100) / 100,
      lastMonth: Math.round(lastMonthBalance * 100) / 100,
      percentChange: Math.round(percentChange),
      currency: targetCurrency,
    });
  } catch (error) {
    console.error('Erreur GET /analytics/month-comparison:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/analytics/insights - Génère des insights automatiques
router.get('/insights', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // FAKE DATA MODE
    if (USE_FAKE_DATA) {
      console.log('[Analytics API] Returning FAKE insights for demo');
      return res.json({
        insights: FAKE_INSIGHTS,
        period: 'this_month',
        currency: 'EUR',
      });
    }

    const targetCurrency = await getUserCurrency(userId);
    const now = new Date();
    const insights: { icon: string; message: string; type: 'positive' | 'negative' | 'neutral' }[] = [];

    // Périodes
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    // Transactions du mois en cours
    const thisMonthTx = await prisma.transaction.findMany({
      where: { userId, date: { gte: thisMonthStart, lte: thisMonthEnd } },
    });

    // Transactions du mois dernier
    const lastMonthTx = await prisma.transaction.findMany({
      where: { userId, date: { gte: lastMonthStart, lte: lastMonthEnd } },
    });

    // Calculs mois en cours
    let thisMonthIncome = 0;
    let thisMonthExpenses = 0;
    const thisMonthCategories: Record<string, number> = {};

    for (const tx of thisMonthTx) {
      const originalCurrency = (tx as any).originalCurrency || 'EUR';
      const amount = await convertAmount(Math.abs(tx.amount), originalCurrency, targetCurrency);

      if (tx.type === 'credit' || tx.amount > 0) {
        thisMonthIncome += amount;
      } else {
        thisMonthExpenses += amount;
        const cat = tx.category || 'autres';
        thisMonthCategories[cat] = (thisMonthCategories[cat] || 0) + amount;
      }
    }

    // Calculs mois dernier
    let lastMonthIncome = 0;
    let lastMonthExpenses = 0;
    const lastMonthCategories: Record<string, number> = {};

    for (const tx of lastMonthTx) {
      const originalCurrency = (tx as any).originalCurrency || 'EUR';
      const amount = await convertAmount(Math.abs(tx.amount), originalCurrency, targetCurrency);

      if (tx.type === 'credit' || tx.amount > 0) {
        lastMonthIncome += amount;
      } else {
        lastMonthExpenses += amount;
        const cat = tx.category || 'autres';
        lastMonthCategories[cat] = (lastMonthCategories[cat] || 0) + amount;
      }
    }

    const thisMonthNet = thisMonthIncome - thisMonthExpenses;
    const lastMonthNet = lastMonthIncome - lastMonthExpenses;

    // Insight 1: Évolution du solde
    if (lastMonthNet !== 0) {
      const changePercent = Math.round(((thisMonthNet - lastMonthNet) / Math.abs(lastMonthNet)) * 100);
      if (changePercent > 10) {
        insights.push({
          icon: '📈',
          message: `Ton solde a augmenté de ${changePercent}% par rapport au mois dernier`,
          type: 'positive',
        });
      } else if (changePercent < -10) {
        insights.push({
          icon: '📉',
          message: `Ton solde a diminué de ${Math.abs(changePercent)}% par rapport au mois dernier`,
          type: 'negative',
        });
      }
    }

    // Insight 2: Catégories avec forte variation
    for (const [cat, thisAmount] of Object.entries(thisMonthCategories)) {
      const lastAmount = lastMonthCategories[cat] || 0;
      if (lastAmount > 0) {
        const changePercent = Math.round(((thisAmount - lastAmount) / lastAmount) * 100);
        const catLabel = cat.charAt(0).toUpperCase() + cat.slice(1);

        if (changePercent > 25 && thisAmount > 50) {
          insights.push({
            icon: '⚠️',
            message: `Tes dépenses en ${catLabel} ont augmenté de ${changePercent}% ce mois-ci`,
            type: 'negative',
          });
        } else if (changePercent < -20 && lastAmount > 50) {
          insights.push({
            icon: '✅',
            message: `Tu as réduit tes dépenses ${catLabel} de ${Math.abs(changePercent)}%`,
            type: 'positive',
          });
        }
      }
    }

    // Insight 3: Vérification des budgets
    const budgets = await prisma.budget.findMany({
      where: { userId },
    });

    for (const budget of budgets) {
      const categoryKey = budget.category.toLowerCase();
      const spent = thisMonthCategories[categoryKey] || 0;
      const budgetAmount = budget.amountMonthly;
      const percentUsed = Math.round((spent / budgetAmount) * 100);

      if (percentUsed <= 90 && percentUsed > 0) {
        insights.push({
          icon: '✅',
          message: `Tu as bien respecté ton budget ${budget.category} (${percentUsed}% utilisé)`,
          type: 'positive',
        });
      } else if (percentUsed > 100) {
        insights.push({
          icon: '🚨',
          message: `Budget ${budget.category} dépassé de ${percentUsed - 100}%`,
          type: 'negative',
        });
      }
    }

    // Insight 4: Projection d'économies
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysPassed = now.getDate();
    const daysRemaining = daysInMonth - daysPassed;

    if (daysPassed >= 10 && thisMonthNet > 0) {
      const projectedSavings = Math.round(thisMonthNet * (daysInMonth / daysPassed));
      insights.push({
        icon: '💡',
        message: `Si tu continues comme ça, tu économiseras ~${projectedSavings}${targetCurrency === 'EUR' ? '€' : targetCurrency} ce mois`,
        type: 'positive',
      });
    }

    // Insight 5: Top dépense inhabituelle
    const topCategory = Object.entries(thisMonthCategories)
      .sort(([, a], [, b]) => b - a)[0];

    if (topCategory) {
      const [cat, amount] = topCategory;
      const lastAmount = lastMonthCategories[cat] || 0;
      if (amount > lastAmount * 1.5 && amount > 200) {
        const catLabel = cat.charAt(0).toUpperCase() + cat.slice(1);
        insights.push({
          icon: '🔍',
          message: `${catLabel} est ta plus grosse catégorie de dépenses avec ${Math.round(amount)}${targetCurrency === 'EUR' ? '€' : targetCurrency}`,
          type: 'neutral',
        });
      }
    }

    // Limite à 5 insights max
    res.json({
      insights: insights.slice(0, 5),
      period: 'this_month',
      currency: targetCurrency,
    });
  } catch (error) {
    console.error('Erreur GET /analytics/insights:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
