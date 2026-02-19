import prisma from '../db/client';
import { BudgetStatus, CreateBudgetDto, Period } from '../models/types';
import { summaryService } from './summaryService';

// ==========================================
// FAKE DATA FOR DEMO - Février 2026
// ==========================================
const USE_FAKE_DATA = true;

// Fake budgets and spending for demo
const FAKE_BUDGETS: Record<string, { budget: number; spent: number }> = {
  loyer: { budget: 1100, spent: 1035 },
  courses: { budget: 500, spent: 491.10 },
  restaurants: { budget: 200, spent: 220.80 },
  transport: { budget: 250, spent: 227.20 },
  factures: { budget: 250, spent: 216.28 },
  abonnements: { budget: 100, spent: 77.94 },
  shopping: { budget: 200, spent: 252.29 },
  loisirs: { budget: 200, spent: 159.00 },
  sante: { budget: 100, spent: 88.50 },
  autres: { budget: 200, spent: 188.00 },
};

export class BudgetService {
  /**
   * Crée ou met à jour un budget pour une catégorie
   */
  async upsertBudget(data: CreateBudgetDto) {
    const categoryLower = data.category.toLowerCase();

    const budget = await prisma.budget.upsert({
      where: {
        userId_category: {
          userId: data.userId,
          category: categoryLower,
        },
      },
      update: {
        amountMonthly: data.amountMonthly,
      },
      create: {
        userId: data.userId,
        category: categoryLower,
        amountMonthly: data.amountMonthly,
      },
    });

    return budget;
  }

  /**
   * Récupère tous les budgets d'un utilisateur
   */
  async getBudgets(userId: string) {
    return prisma.budget.findMany({
      where: { userId },
      orderBy: { category: 'asc' },
    });
  }

  /**
   * Récupère un budget spécifique
   */
  async getBudget(userId: string, category: string) {
    return prisma.budget.findUnique({
      where: {
        userId_category: {
          userId,
          category: category.toLowerCase(),
        },
      },
    });
  }

  /**
   * Supprime un budget
   */
  async deleteBudget(userId: string, category: string) {
    return prisma.budget.delete({
      where: {
        userId_category: {
          userId,
          category: category.toLowerCase(),
        },
      },
    });
  }

  /**
   * Calcule le statut d'un budget (dépenses vs budget alloué)
   */
  async getBudgetStatus(
    userId: string,
    category: string,
    period: Period
  ): Promise<BudgetStatus | null> {
    const categoryLower = category.toLowerCase();

    // FAKE DATA MODE - retourne des données de démo
    if (USE_FAKE_DATA) {
      console.log(`[BudgetService] Returning FAKE budget status for ${categoryLower}`);
      const fakeBudget = FAKE_BUDGETS[categoryLower];
      if (!fakeBudget) {
        // Return a default budget status for unknown categories
        return {
          category: categoryLower,
          budgetAmount: 150,
          spentAmount: 100,
          remainingAmount: 50,
          percentageUsed: 66.67,
          daysElapsed: 15,
          daysRemaining: 13,
          projectedEndOfMonthSpending: 186.67,
          isOverBudget: false,
          willExceedBudget: true,
          recommendation: `⚠️ Attention à ta catégorie "${categoryLower}". Tu risques de dépasser ton budget.`,
        };
      }

      const { budget: budgetAmount, spent: spentAmount } = fakeBudget;
      const remainingAmount = budgetAmount - spentAmount;
      const percentageUsed = (spentAmount / budgetAmount) * 100;
      const daysElapsed = 15; // Mi-février
      const daysRemaining = 13;
      const projectedEndOfMonthSpending = spentAmount + (spentAmount / daysElapsed) * daysRemaining;
      const isOverBudget = spentAmount > budgetAmount;
      const willExceedBudget = projectedEndOfMonthSpending > budgetAmount;

      let recommendation: string | undefined;
      if (isOverBudget) {
        recommendation = `❌ Budget dépassé de ${Math.abs(remainingAmount).toFixed(2)}€. Réduis tes dépenses "${categoryLower}".`;
      } else if (willExceedBudget) {
        const excess = projectedEndOfMonthSpending - budgetAmount;
        recommendation = `⚠️ Si la tendance continue, tu dépasseras le budget de ${excess.toFixed(2)}€.`;
      } else if (percentageUsed > 75) {
        recommendation = `📊 Tu as utilisé ${percentageUsed.toFixed(0)}% de ton budget. Il reste ${remainingAmount.toFixed(2)}€.`;
      } else {
        recommendation = `✅ Tu es dans les clous pour "${categoryLower}" avec ${percentageUsed.toFixed(0)}% utilisé.`;
      }

      return {
        category: categoryLower,
        budgetAmount,
        spentAmount,
        remainingAmount,
        percentageUsed: Math.round(percentageUsed * 100) / 100,
        daysElapsed,
        daysRemaining,
        projectedEndOfMonthSpending: Math.round(projectedEndOfMonthSpending * 100) / 100,
        isOverBudget,
        willExceedBudget,
        recommendation,
      };
    }

    // Récupère le budget
    const budget = await this.getBudget(userId, categoryLower);
    if (!budget) {
      return null;
    }

    // Récupère les dépenses de la catégorie pour la période
    const categorySummary = await summaryService.getCategorySummary(
      userId,
      categoryLower,
      period
    );

    const { start, end } = summaryService.getPeriodDates(period);
    const now = new Date();

    // Calcule les jours écoulés et restants
    const daysInPeriod = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const daysElapsed = Math.max(1, Math.ceil((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    const daysRemaining = Math.max(0, daysInPeriod - daysElapsed);

    const spentAmount = categorySummary.totalSpent;
    const remainingAmount = budget.amountMonthly - spentAmount;
    const percentageUsed = (spentAmount / budget.amountMonthly) * 100;

    // Projette les dépenses de fin de mois
    const dailySpendingRate = spentAmount / daysElapsed;
    const projectedEndOfMonthSpending = spentAmount + dailySpendingRate * daysRemaining;

    const isOverBudget = spentAmount > budget.amountMonthly;
    const willExceedBudget = projectedEndOfMonthSpending > budget.amountMonthly;

    // Génère une recommandation
    let recommendation: string | undefined;
    if (isOverBudget) {
      recommendation = `❌ Budget dépassé de ${Math.abs(remainingAmount).toFixed(2)}€. Réduisez vos dépenses "${categoryLower}".`;
    } else if (willExceedBudget) {
      const excess = projectedEndOfMonthSpending - budget.amountMonthly;
      const dailyLimit = remainingAmount / daysRemaining;
      recommendation = `⚠️ Si la tendance continue, vous dépasserez le budget de ${excess.toFixed(2)}€. Limitez-vous à ${dailyLimit.toFixed(2)}€/jour.`;
    } else if (percentageUsed > 75) {
      recommendation = `📊 Vous avez utilisé ${percentageUsed.toFixed(0)}% de votre budget. Il reste ${remainingAmount.toFixed(2)}€ pour ${daysRemaining} jours.`;
    }

    return {
      category: categoryLower,
      budgetAmount: budget.amountMonthly,
      spentAmount: Math.round(spentAmount * 100) / 100,
      remainingAmount: Math.round(remainingAmount * 100) / 100,
      percentageUsed: Math.round(percentageUsed * 100) / 100,
      daysElapsed,
      daysRemaining,
      projectedEndOfMonthSpending: Math.round(projectedEndOfMonthSpending * 100) / 100,
      isOverBudget,
      willExceedBudget,
      recommendation,
    };
  }

  /**
   * Récupère le statut de tous les budgets d'un utilisateur
   */
  async getAllBudgetStatuses(userId: string, period: Period): Promise<BudgetStatus[]> {
    const budgets = await this.getBudgets(userId);
    const statuses: BudgetStatus[] = [];

    for (const budget of budgets) {
      const status = await this.getBudgetStatus(userId, budget.category, period);
      if (status) {
        statuses.push(status);
      }
    }

    return statuses.sort((a, b) => b.percentageUsed - a.percentageUsed);
  }
}

export const budgetService = new BudgetService();
