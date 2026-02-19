import prisma from '../db/client';
import { ImportTransactionDto } from '../models/types';

export class TransactionService {
  /**
   * Importe une liste de transactions pour un utilisateur
   */
  async importTransactions(userId: string, transactions: ImportTransactionDto[]) {
    const data = transactions.map((t) => ({
      userId,
      date: new Date(t.date),
      label: t.label,
      amount: t.amount,
      type: t.type,
      category: t.category.toLowerCase(),
      isRecurring: t.isRecurring ?? false,
    }));

    const result = await prisma.transaction.createMany({
      data,
      skipDuplicates: true,
    });

    return {
      imported: result.count,
      total: transactions.length,
    };
  }

  /**
   * Récupère les transactions d'un utilisateur pour une période donnée
   */
  async getTransactions(
    userId: string,
    startDate: Date,
    endDate: Date,
    category?: string
  ) {
    const where: any = {
      userId,
      date: {
        gte: startDate,
        lte: endDate,
      },
    };

    if (category) {
      where.category = category.toLowerCase();
    }

    return prisma.transaction.findMany({
      where,
      orderBy: { date: 'desc' },
    });
  }

  /**
   * Récupère les transactions récurrentes d'un utilisateur
   */
  async getRecurringTransactions(userId: string) {
    return prisma.transaction.findMany({
      where: {
        userId,
        isRecurring: true,
      },
      orderBy: { date: 'desc' },
    });
  }

  /**
   * Supprime toutes les transactions d'un utilisateur (utile pour reset/tests)
   */
  async deleteAllTransactions(userId: string) {
    const result = await prisma.transaction.deleteMany({
      where: { userId },
    });
    return { deleted: result.count };
  }

  /**
   * Met à jour la catégorie d'une transaction
   */
  async updateTransactionCategory(transactionId: string, category: string) {
    try {
      return await prisma.transaction.update({
        where: { id: transactionId },
        data: { category },
      });
    } catch {
      return null;
    }
  }
}

export const transactionService = new TransactionService();
