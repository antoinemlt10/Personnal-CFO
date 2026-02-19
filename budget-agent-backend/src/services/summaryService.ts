import prisma from '../db/client';
import {
  Period,
  FinancialSummary,
  CategoryBreakdown,
  CategorySummary,
} from '../models/types';
import { convertAmount } from '../utils/currency';

// ==========================================
// FAKE DATA FOR DEMO - Février 2026
// ==========================================
const USE_FAKE_DATA = true;

const FAKE_SUMMARY_DATA = {
  totalIncome: 3450,
  totalExpenses: 2956.11,
  netBalance: 493.89,
  transactionCount: 55,
  categoryBreakdown: [
    { category: 'loyer', total: 1035, transactionCount: 2, percentage: 35.0 },
    { category: 'courses', total: 491.10, transactionCount: 10, percentage: 16.6 },
    { category: 'shopping', total: 252.29, transactionCount: 5, percentage: 8.5 },
    { category: 'transport', total: 227.20, transactionCount: 5, percentage: 7.7 },
    { category: 'restaurants', total: 220.80, transactionCount: 8, percentage: 7.5 },
    { category: 'factures', total: 216.28, transactionCount: 5, percentage: 7.3 },
    { category: 'loisirs', total: 159.00, transactionCount: 4, percentage: 5.4 },
    { category: 'abonnements', total: 77.94, transactionCount: 6, percentage: 2.6 },
    { category: 'sante', total: 88.50, transactionCount: 3, percentage: 3.0 },
    { category: 'autres', total: 188.00, transactionCount: 5, percentage: 6.4 },
  ],
  currency: 'EUR',
};

export class SummaryService {
  /**
   * Calcule les dates de début et fin pour une période donnée
   */
  getPeriodDates(period: Period): { start: Date; end: Date; label: string } {
    const now = new Date();
    let start: Date;
    let end: Date;
    let label: string;

    switch (period) {
      case 'this_month':
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        label = `${start.toLocaleString('fr-FR', { month: 'long', year: 'numeric' })}`;
        break;

      case 'last_month':
        start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        label = `${start.toLocaleString('fr-FR', { month: 'long', year: 'numeric' })}`;
        break;

      case 'last_3_months':
        start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        label = 'Derniers 3 mois';
        break;

      case 'this_year':
        start = new Date(now.getFullYear(), 0, 1);
        end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
        label = `Année ${now.getFullYear()}`;
        break;

      default:
        // Par défaut: mois en cours
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        label = `${start.toLocaleString('fr-FR', { month: 'long', year: 'numeric' })}`;
    }

    return { start, end, label };
  }

  /**
   * Récupère la devise préférée d'un utilisateur
   */
  async getUserCurrency(userId: string): Promise<string> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { currency: true },
    });
    return user?.currency || 'EUR';
  }

  /**
   * Génère un résumé financier complet pour un utilisateur et une période
   * Tous les montants sont convertis dans la devise préférée de l'utilisateur
   */
  async getSummary(userId: string, period: Period): Promise<FinancialSummary> {
    const { start, end, label } = this.getPeriodDates(period);

    // FAKE DATA MODE - retourne des données de démo
    if (USE_FAKE_DATA) {
      console.log('[SummaryService] Returning FAKE summary data for demo');
      return {
        period: { start, end, label },
        ...FAKE_SUMMARY_DATA,
      };
    }

    // Récupère la devise préférée de l'utilisateur
    const targetCurrency = await this.getUserCurrency(userId);

    // Récupère toutes les transactions de la période
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: {
          gte: start,
          lte: end,
        },
      },
    });

    // Calcule les totaux avec conversion de devise
    let totalIncome = 0;
    let totalExpenses = 0;
    const categoryTotals: Record<string, { total: number; count: number }> = {};

    for (const tx of transactions) {
      // Convertir le montant dans la devise cible
      const originalCurrency = (tx as any).originalCurrency || 'EUR';
      const convertedAmount = await convertAmount(
        Math.abs(tx.amount),
        originalCurrency,
        targetCurrency
      );

      if (tx.type === 'credit') {
        totalIncome += convertedAmount;
      } else {
        totalExpenses += convertedAmount;

        // Agrège par catégorie (seulement les dépenses)
        if (!categoryTotals[tx.category]) {
          categoryTotals[tx.category] = { total: 0, count: 0 };
        }
        categoryTotals[tx.category].total += convertedAmount;
        categoryTotals[tx.category].count += 1;
      }
    }

    // Construit le breakdown par catégorie
    const categoryBreakdown: CategoryBreakdown[] = Object.entries(categoryTotals)
      .map(([category, data]) => ({
        category,
        total: Math.round(data.total * 100) / 100,
        transactionCount: data.count,
        percentage: totalExpenses > 0
          ? Math.round((data.total / totalExpenses) * 10000) / 100
          : 0,
      }))
      .sort((a, b) => b.total - a.total);

    return {
      period: { start, end, label },
      totalIncome: Math.round(totalIncome * 100) / 100,
      totalExpenses: Math.round(totalExpenses * 100) / 100,
      netBalance: Math.round((totalIncome - totalExpenses) * 100) / 100,
      transactionCount: transactions.length,
      categoryBreakdown,
      currency: targetCurrency, // Ajoute la devise pour le frontend
    };
  }

  /**
   * Récupère le résumé pour une catégorie spécifique
   * Tous les montants sont convertis dans la devise préférée de l'utilisateur
   */
  async getCategorySummary(
    userId: string,
    category: string,
    period: Period
  ): Promise<CategorySummary> {
    const { start, end } = this.getPeriodDates(period);
    const categoryLower = category.toLowerCase();

    // Récupère la devise préférée de l'utilisateur
    const targetCurrency = await this.getUserCurrency(userId);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        category: categoryLower,
        type: 'debit', // Seulement les dépenses
        date: {
          gte: start,
          lte: end,
        },
      },
      orderBy: { date: 'desc' },
    });

    // Convertir chaque transaction
    const convertedTransactions = await Promise.all(
      transactions.map(async (tx) => {
        const originalCurrency = (tx as any).originalCurrency || 'EUR';
        const convertedAmount = await convertAmount(
          Math.abs(tx.amount),
          originalCurrency,
          targetCurrency
        );
        return {
          id: tx.id,
          date: tx.date,
          label: tx.label,
          amount: convertedAmount,
        };
      })
    );

    const totalSpent = convertedTransactions.reduce(
      (sum, tx) => sum + tx.amount,
      0
    );

    return {
      category: categoryLower,
      period: { start, end },
      totalSpent: Math.round(totalSpent * 100) / 100,
      transactionCount: transactions.length,
      transactions: convertedTransactions,
      currency: targetCurrency, // Ajoute la devise pour le frontend
    };
  }

  /**
   * Liste toutes les catégories utilisées par un utilisateur
   */
  async getCategories(userId: string): Promise<string[]> {
    const categories = await prisma.transaction.findMany({
      where: { userId },
      select: { category: true },
      distinct: ['category'],
    });

    return categories.map((c) => c.category);
  }
}

export const summaryService = new SummaryService();
