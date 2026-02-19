import prisma from '../db/client';
import { CashflowForecast, Period } from '../models/types';
import { summaryService } from './summaryService';

// ==========================================
// FAKE DATA FOR DEMO - Février 2026
// ==========================================
const USE_FAKE_DATA = true;

export class ForecastService {
  /**
   * Calcule une projection de cashflow pour la fin du mois
   *
   * Méthode:
   * 1. On calcule les dépenses/revenus moyens par jour sur la période écoulée
   * 2. On extrapole sur les jours restants du mois
   * 3. On estime le solde de fin de mois
   */
  async getCashflowForecast(userId: string, period: Period): Promise<CashflowForecast> {
    const { start, end } = summaryService.getPeriodDates(period);
    const now = new Date();

    // FAKE DATA MODE - retourne des données de démo pour février 2026
    if (USE_FAKE_DATA) {
      console.log('[ForecastService] Returning FAKE cashflow forecast for demo');

      // Données basées sur les fake transactions de février 2026
      const currentIncome = 3450;
      const currentExpenses = 2956.11;
      const currentBalance = currentIncome - currentExpenses; // 493.89€

      const daysElapsed = 15; // Mi-février
      const daysRemaining = 13;
      const averageDailyExpense = currentExpenses / daysElapsed; // ~197€/jour
      const averageDailyIncome = currentIncome / daysElapsed; // ~230€/jour

      // Projection fin de mois (reste environ 13 jours)
      // Mais les revenus sont déjà reçus (salaire), donc on ne compte que les dépenses futures
      const projectedRemainingExpenses = averageDailyExpense * daysRemaining;
      const projectedTotalExpenses = currentExpenses + projectedRemainingExpenses;
      const projectedTotalIncome = currentIncome; // Déjà reçu
      const projectedEndOfMonthBalance = projectedTotalIncome - projectedTotalExpenses;

      return {
        period: { start, end },
        daysElapsed,
        daysRemaining,
        currentBalance: Math.round(currentBalance * 100) / 100,
        averageDailyExpense: Math.round(averageDailyExpense * 100) / 100,
        averageDailyIncome: Math.round(averageDailyIncome * 100) / 100,
        projectedEndOfMonthBalance: Math.round(projectedEndOfMonthBalance * 100) / 100,
        projectedTotalExpenses: Math.round(projectedTotalExpenses * 100) / 100,
        projectedTotalIncome: Math.round(projectedTotalIncome * 100) / 100,
        warning: projectedEndOfMonthBalance < 200
          ? `⚠️ Attention: Épargne projetée faible (${Math.round(projectedEndOfMonthBalance)}€) en fin de mois.`
          : undefined,
      };
    }

    // Calcule le nombre de jours écoulés et restants
    const daysInPeriod = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const daysElapsed = Math.max(1, Math.ceil((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
    const daysRemaining = Math.max(0, daysInPeriod - daysElapsed);

    // Récupère les transactions de la période écoulée (jusqu'à aujourd'hui)
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: {
          gte: start,
          lte: now > end ? end : now,
        },
      },
    });

    // Calcule les totaux actuels
    let currentIncome = 0;
    let currentExpenses = 0;

    for (const tx of transactions) {
      if (tx.type === 'credit') {
        currentIncome += Math.abs(tx.amount);
      } else {
        currentExpenses += Math.abs(tx.amount);
      }
    }

    const currentBalance = currentIncome - currentExpenses;

    // Calcule les moyennes journalières
    const averageDailyExpense = currentExpenses / daysElapsed;
    const averageDailyIncome = currentIncome / daysElapsed;

    // Projette sur les jours restants
    const projectedRemainingExpenses = averageDailyExpense * daysRemaining;
    const projectedRemainingIncome = averageDailyIncome * daysRemaining;

    const projectedTotalExpenses = currentExpenses + projectedRemainingExpenses;
    const projectedTotalIncome = currentIncome + projectedRemainingIncome;
    const projectedEndOfMonthBalance = projectedTotalIncome - projectedTotalExpenses;

    // Génère un avertissement si nécessaire
    let warning: string | undefined;
    if (projectedEndOfMonthBalance < 0) {
      warning = `⚠️ Attention: Solde projeté négatif de ${Math.abs(projectedEndOfMonthBalance).toFixed(2)}€ en fin de mois.`;
    } else if (projectedEndOfMonthBalance < currentIncome * 0.1) {
      warning = `⚠️ Attention: Faible épargne projetée (${projectedEndOfMonthBalance.toFixed(2)}€).`;
    }

    return {
      period: { start, end },
      daysElapsed,
      daysRemaining,
      currentBalance: Math.round(currentBalance * 100) / 100,
      averageDailyExpense: Math.round(averageDailyExpense * 100) / 100,
      averageDailyIncome: Math.round(averageDailyIncome * 100) / 100,
      projectedEndOfMonthBalance: Math.round(projectedEndOfMonthBalance * 100) / 100,
      projectedTotalExpenses: Math.round(projectedTotalExpenses * 100) / 100,
      projectedTotalIncome: Math.round(projectedTotalIncome * 100) / 100,
      warning,
    };
  }

  /**
   * Projection plus détaillée avec prise en compte des transactions récurrentes
   */
  async getEnhancedForecast(userId: string, period: Period) {
    const basicForecast = await this.getCashflowForecast(userId, period);

    // Récupère les transactions récurrentes pour ajuster la projection
    const recurringTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        isRecurring: true,
      },
    });

    // Calcule l'impact des transactions récurrentes non encore comptées
    const { end } = summaryService.getPeriodDates(period);
    const now = new Date();

    let expectedRecurringExpenses = 0;
    let expectedRecurringIncome = 0;

    for (const tx of recurringTransactions) {
      // Vérifie si la transaction récurrente est attendue ce mois
      // (simplification: on suppose que la date du mois = jour de la transaction)
      const txDay = tx.date.getDate();
      const currentDay = now.getDate();

      // Si le jour de la transaction récurrente est après aujourd'hui mais avant fin du mois
      if (txDay > currentDay && txDay <= end.getDate()) {
        if (tx.type === 'credit') {
          expectedRecurringIncome += Math.abs(tx.amount);
        } else {
          expectedRecurringExpenses += Math.abs(tx.amount);
        }
      }
    }

    return {
      ...basicForecast,
      recurringAdjustment: {
        expectedRecurringExpenses,
        expectedRecurringIncome,
        adjustedProjectedBalance:
          basicForecast.projectedEndOfMonthBalance +
          expectedRecurringIncome -
          expectedRecurringExpenses,
      },
    };
  }
}

export const forecastService = new ForecastService();
