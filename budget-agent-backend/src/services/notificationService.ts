import prisma from '../db/client';

export class NotificationService {
  /**
   * Crée une notification
   */
  async createNotification(data: {
    userId: string;
    type: string;
    title: string;
    message: string;
    severity?: 'info' | 'warning' | 'success' | 'error';
    actionUrl?: string;
    metadata?: Record<string, any>;
  }) {
    return prisma.notification.create({
      data: {
        userId: data.userId,
        type: data.type,
        title: data.title,
        message: data.message,
        severity: data.severity || 'info',
        actionUrl: data.actionUrl,
        metadata: data.metadata,
      },
    });
  }

  /**
   * Vérifie les alertes de budget pour un utilisateur
   * Génère des notifications si un budget est dépassé ou proche du dépassement
   */
  async checkBudgetAlerts(userId: string): Promise<void> {
    // Récupère tous les budgets de l'utilisateur
    const budgets = await prisma.budget.findMany({
      where: { userId },
    });

    if (budgets.length === 0) return;

    // Calcule les dépenses du mois en cours par catégorie
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startOfMonth, lte: endOfMonth },
        OR: [{ type: 'debit' }, { amount: { lt: 0 } }],
      },
    });

    // Agrège les dépenses par catégorie
    const expensesByCategory: Record<string, number> = {};
    for (const tx of transactions) {
      const cat = tx.category.toLowerCase();
      expensesByCategory[cat] = (expensesByCategory[cat] || 0) + Math.abs(tx.amount);
    }

    // Vérifie chaque budget
    for (const budget of budgets) {
      const spent = expensesByCategory[budget.category.toLowerCase()] || 0;
      const percentage = (spent / budget.amountMonthly) * 100;

      // Vérifie si une notification similaire existe déjà ce mois
      const existingNotif = await prisma.notification.findFirst({
        where: {
          userId,
          type: 'budget_alert',
          createdAt: { gte: startOfMonth },
          metadata: {
            path: ['category'],
            equals: budget.category,
          },
        },
      });

      if (existingNotif) continue;

      if (percentage >= 100) {
        await this.createNotification({
          userId,
          type: 'budget_alert',
          title: `🚨 Budget ${budget.category} dépassé`,
          message: `Tu as dépensé ${Math.round(spent)} € sur un budget de ${budget.amountMonthly} € pour ${budget.category} ce mois-ci. C'est ${Math.round(percentage - 100)}% de plus que prévu.`,
          severity: 'error',
          actionUrl: '/categories',
          metadata: { category: budget.category, spent, budget: budget.amountMonthly, percentage },
        });
      } else if (percentage >= 80) {
        await this.createNotification({
          userId,
          type: 'budget_alert',
          title: `⚠️ Budget ${budget.category} bientôt atteint`,
          message: `Tu as utilisé ${Math.round(percentage)}% de ton budget ${budget.category}. Il te reste ${Math.round(budget.amountMonthly - spent)} € jusqu'à la fin du mois.`,
          severity: 'warning',
          actionUrl: '/categories',
          metadata: { category: budget.category, spent, budget: budget.amountMonthly, percentage },
        });
      }
    }
  }

  /**
   * Vérifie si un objectif est atteint et crée une notification
   */
  async checkGoalAchievement(userId: string, goalId: string): Promise<void> {
    const goal = await prisma.goal.findUnique({
      where: { id: goalId },
    });

    if (!goal || goal.status === 'completed') return;

    const current = Number(goal.currentAmount);
    const target = Number(goal.targetAmount);

    if (current >= target) {
      await this.createNotification({
        userId,
        type: 'goal_achieved',
        title: '🎉 Objectif atteint !',
        message: `Bravo ! Tu as atteint ton objectif "${goal.title}". Tu as économisé ${target} €.`,
        severity: 'success',
        actionUrl: '/goals',
        metadata: { goalId, title: goal.title, amount: target },
      });

      await prisma.goal.update({
        where: { id: goalId },
        data: { status: 'completed' },
      });
    }
  }

  /**
   * Vérifie les dépenses inhabituelles
   */
  async checkUnusualExpense(userId: string, transactionId: string): Promise<void> {
    const transaction = await prisma.transaction.findUnique({
      where: { id: transactionId },
    });

    if (!transaction || transaction.type !== 'debit') return;

    const amount = Math.abs(transaction.amount);

    // Calcule la moyenne des transactions de cette catégorie sur les 3 derniers mois
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const historicalTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        category: transaction.category,
        date: { gte: threeMonthsAgo },
        OR: [{ type: 'debit' }, { amount: { lt: 0 } }],
      },
    });

    if (historicalTransactions.length < 5) return; // Pas assez de données

    const avgAmount =
      historicalTransactions.reduce((sum, tx) => sum + Math.abs(tx.amount), 0) /
      historicalTransactions.length;

    // Si la transaction est 3x supérieure à la moyenne
    if (amount > avgAmount * 3 && amount > 50) {
      await this.createNotification({
        userId,
        type: 'unusual_expense',
        title: '💡 Dépense inhabituelle détectée',
        message: `Une dépense de ${amount} € en ${transaction.category} a été enregistrée. C'est bien plus que d'habitude (moyenne: ${Math.round(avgAmount)} €).`,
        severity: 'info',
        metadata: { transactionId, amount, category: transaction.category, average: avgAmount },
      });
    }
  }

  /**
   * Vérifie les deadlines d'objectifs proches
   */
  async checkGoalDeadlines(userId: string): Promise<void> {
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    const goals = await prisma.goal.findMany({
      where: {
        userId,
        status: 'active',
        deadline: {
          gte: new Date(),
          lte: sevenDaysFromNow,
        },
      },
    });

    for (const goal of goals) {
      if (!goal.deadline) continue;

      // Vérifie si une notification existe déjà pour cet objectif cette semaine
      const existingNotif = await prisma.notification.findFirst({
        where: {
          userId,
          type: 'goal_deadline',
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
          metadata: {
            path: ['goalId'],
            equals: goal.id,
          },
        },
      });

      if (existingNotif) continue;

      const daysLeft = Math.ceil(
        (goal.deadline.getTime() - Date.now()) / (24 * 60 * 60 * 1000)
      );
      const current = Number(goal.currentAmount);
      const target = Number(goal.targetAmount);
      const progress = Math.round((current / target) * 100);

      await this.createNotification({
        userId,
        type: 'goal_deadline',
        title: `⏰ Objectif en approche (J-${daysLeft})`,
        message: `Il te reste ${daysLeft} jours pour atteindre "${goal.title}". Tu en es à ${progress}% (${current}/${target} €).`,
        severity: 'warning',
        actionUrl: '/goals',
        metadata: { goalId: goal.id, daysLeft, progress, current, target },
      });
    }
  }

  /**
   * Génère une notification de rapport mensuel
   */
  async generateMonthlyReportNotification(userId: string): Promise<void> {
    const now = new Date();
    const monthName = now.toLocaleDateString('fr-FR', { month: 'long' });

    await this.createNotification({
      userId,
      type: 'monthly_report',
      title: '📊 Ton rapport mensuel est prêt',
      message: `Découvre comment s'est passé ton mois de ${monthName} financièrement. Consulte tes statistiques et tendances.`,
      severity: 'info',
      actionUrl: '/analytics',
    });
  }
}

export const notificationService = new NotificationService();
