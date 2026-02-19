import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedNotifications() {
  const userId = 'user-test-001';

  // Supprime les anciennes notifications de test
  await prisma.notification.deleteMany({
    where: { userId },
  });

  // Crée des notifications de test variées
  const notifications = [
    {
      userId,
      type: 'budget_alert',
      title: 'Budget Alimentation dépassé!',
      message: 'Vous avez dépensé 520€ sur un budget de 500€ pour la catégorie Alimentation ce mois-ci. Pensez à ajuster vos dépenses.',
      severity: 'error',
      isRead: false,
      actionUrl: '/categories',
      metadata: { category: 'Alimentation', spent: 520, budget: 500 },
    },
    {
      userId,
      type: 'budget_alert',
      title: 'Attention: Budget Transport à 85%',
      message: 'Vous avez utilisé 85% de votre budget Transport (170€ sur 200€). Il vous reste 30€ pour le reste du mois.',
      severity: 'warning',
      isRead: false,
      actionUrl: '/categories',
      metadata: { category: 'Transport', spent: 170, budget: 200, percentage: 85 },
    },
    {
      userId,
      type: 'goal_achieved',
      title: 'Objectif atteint! 🎉',
      message: 'Félicitations! Vous avez atteint votre objectif "Fonds d\'urgence" de 3000€. Excellent travail!',
      severity: 'success',
      isRead: false,
      actionUrl: '/goals',
      metadata: { goalId: 'goal-001', goalTitle: "Fonds d'urgence", amount: 3000 },
    },
    {
      userId,
      type: 'goal_deadline',
      title: 'Échéance proche pour "Vacances été"',
      message: 'Votre objectif "Vacances été" arrive à échéance dans 7 jours. Il vous reste 450€ à épargner sur 2000€.',
      severity: 'warning',
      isRead: false,
      actionUrl: '/goals',
      metadata: { goalId: 'goal-002', remaining: 450, target: 2000, daysLeft: 7 },
    },
    {
      userId,
      type: 'unusual_expense',
      title: 'Dépense inhabituelle détectée',
      message: 'Une dépense de 350€ chez "Amazon" a été détectée. C\'est 3x plus élevé que vos achats habituels dans cette catégorie.',
      severity: 'info',
      isRead: true,
      actionUrl: '/transactions',
      metadata: { merchant: 'Amazon', amount: 350, category: 'Shopping' },
    },
    {
      userId,
      type: 'monthly_report',
      title: 'Votre rapport mensuel est prêt',
      message: 'Découvrez votre analyse financière de janvier 2025: vous avez économisé 12% de plus que le mois dernier!',
      severity: 'info',
      isRead: true,
      actionUrl: '/',
      metadata: { month: 'janvier', year: 2025, savingsIncrease: 12 },
    },
    {
      userId,
      type: 'budget_alert',
      title: 'Nouveau mois, nouveaux budgets',
      message: 'Vos budgets ont été réinitialisés pour février. Bonne gestion financière!',
      severity: 'info',
      isRead: true,
      actionUrl: '/categories',
    },
  ];

  for (const notif of notifications) {
    await prisma.notification.create({
      data: {
        ...notif,
        metadata: notif.metadata ? JSON.parse(JSON.stringify(notif.metadata)) : null,
      },
    });
    console.log(`✓ Créé: ${notif.title}`);
  }

  console.log(`\n✅ ${notifications.length} notifications de test créées pour ${userId}`);
}

seedNotifications()
  .catch((e) => {
    console.error('Erreur:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
