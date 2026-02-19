/**
 * Script de seed pour peupler la base avec des données de test
 *
 * Usage: npm run db:seed
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ID utilisateur de test (fixe pour faciliter les tests)
const TEST_USER_ID = 'user-test-001';
const TEST_USER_EMAIL = 'test@budget-agent.local';

// Génère une date pour un mois donné (0 = mois actuel, -1 = mois précédent, etc.)
function dateInMonth(monthOffset: number, day: number): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + monthOffset, day);
}

// Type pour une transaction
interface MockTransaction {
  date: Date;
  label: string;
  amount: number;
  type: 'credit' | 'debit';
  category: string;
  isRecurring: boolean;
}

// Génère des transactions variées pour un mois donné
function generateMonthTransactions(monthOffset: number): MockTransaction[] {
  const monthNames = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  const date = dateInMonth(monthOffset, 1);
  const monthName = monthNames[date.getMonth()];

  // Variation aléatoire pour rendre les données plus réalistes
  const salaryVariation = Math.random() > 0.8 ? 200 : 0; // Parfois un bonus
  const freelanceChance = Math.random() > 0.6;
  const extraExpenseChance = Math.random() > 0.5;

  const transactions: MockTransaction[] = [
    // Revenus
    {
      date: dateInMonth(monthOffset, 1),
      label: 'Salaire - Entreprise XYZ',
      amount: 3200 + salaryVariation,
      type: 'credit',
      category: 'salaire',
      isRecurring: true,
    },
  ];

  // Freelance occasionnel
  if (freelanceChance) {
    transactions.push({
      date: dateInMonth(monthOffset, 15),
      label: 'Freelance - Mission ponctuelle',
      amount: 300 + Math.floor(Math.random() * 400),
      type: 'credit',
      category: 'freelance',
      isRecurring: false,
    });
  }

  // Dépenses fixes
  transactions.push(
    {
      date: dateInMonth(monthOffset, 5),
      label: `Loyer ${monthName}`,
      amount: -950,
      type: 'debit',
      category: 'loyer',
      isRecurring: true,
    },
    {
      date: dateInMonth(monthOffset, 5),
      label: 'EDF - Électricité',
      amount: -75 - Math.floor(Math.random() * 30),
      type: 'debit',
      category: 'factures',
      isRecurring: true,
    },
    {
      date: dateInMonth(monthOffset, 6),
      label: 'Assurance habitation',
      amount: -25,
      type: 'debit',
      category: 'assurance',
      isRecurring: true,
    },
    {
      date: dateInMonth(monthOffset, 1),
      label: 'Navigo mensuel',
      amount: -86.40,
      type: 'debit',
      category: 'transport',
      isRecurring: true,
    },
    {
      date: dateInMonth(monthOffset, 6),
      label: 'Netflix',
      amount: -17.99,
      type: 'debit',
      category: 'abonnements',
      isRecurring: true,
    },
    {
      date: dateInMonth(monthOffset, 6),
      label: 'Spotify Premium',
      amount: -10.99,
      type: 'debit',
      category: 'abonnements',
      isRecurring: true,
    },
    {
      date: dateInMonth(monthOffset, 10),
      label: 'Mutuelle santé',
      amount: -45,
      type: 'debit',
      category: 'sante',
      isRecurring: true,
    }
  );

  // Courses (2-4 fois par mois)
  const coursesCount = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < coursesCount; i++) {
    transactions.push({
      date: dateInMonth(monthOffset, 3 + i * 7),
      label: ['Carrefour', 'Monoprix', 'Lidl', 'Auchan'][i % 4] + ' - Courses',
      amount: -(50 + Math.floor(Math.random() * 50)),
      type: 'debit',
      category: 'courses',
      isRecurring: false,
    });
  }

  // Restaurants (2-5 fois par mois)
  const restaurantsCount = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < restaurantsCount; i++) {
    transactions.push({
      date: dateInMonth(monthOffset, 4 + i * 5),
      label: ['Restaurant Le Petit Bistro', 'Uber Eats', 'Sushi Palace', 'Pizzeria Roma', 'Thai Express'][i % 5],
      amount: -(15 + Math.floor(Math.random() * 30)),
      type: 'debit',
      category: 'restaurants',
      isRecurring: false,
    });
  }

  // Loisirs (1-3 fois par mois)
  const loisirsCount = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < loisirsCount; i++) {
    transactions.push({
      date: dateInMonth(monthOffset, 8 + i * 6),
      label: ['Cinéma UGC', 'Concert', 'Escape Game', 'Bowling'][i % 4],
      amount: -(12 + Math.floor(Math.random() * 30)),
      type: 'debit',
      category: 'loisirs',
      isRecurring: false,
    });
  }

  // Dépense extra occasionnelle (shopping, cadeau, etc.)
  if (extraExpenseChance) {
    transactions.push({
      date: dateInMonth(monthOffset, 18),
      label: ['Zara - Vêtements', 'Amazon - Électronique', 'FNAC - Livre', 'Cadeau anniversaire'][Math.floor(Math.random() * 4)],
      amount: -(30 + Math.floor(Math.random() * 100)),
      type: 'debit',
      category: 'shopping',
      isRecurring: false,
    });
  }

  return transactions;
}

// Budgets de test
const mockBudgets = [
  { category: 'courses', amountMonthly: 300 },
  { category: 'restaurants', amountMonthly: 150 },
  { category: 'transport', amountMonthly: 150 },
  { category: 'loisirs', amountMonthly: 100 },
  { category: 'abonnements', amountMonthly: 50 },
  { category: 'shopping', amountMonthly: 100 },
];

async function seed() {
  console.log('🌱 Début du seeding...\n');

  // 1. Crée ou récupère l'utilisateur de test
  const user = await prisma.user.upsert({
    where: { email: TEST_USER_EMAIL },
    update: { id: TEST_USER_ID },
    create: {
      id: TEST_USER_ID,
      email: TEST_USER_EMAIL,
      displayName: 'Antoine',
    },
  });
  console.log(`✅ Utilisateur créé/trouvé: ${user.email} (${user.id})`);

  // 2. Supprime les anciennes données de test
  await prisma.transaction.deleteMany({ where: { userId: user.id } });
  await prisma.budget.deleteMany({ where: { userId: user.id } });
  console.log('🗑️  Anciennes données supprimées');

  // 3. Génère les transactions pour les 6 derniers mois
  const allTransactions: MockTransaction[] = [];
  for (let i = -5; i <= 0; i++) {
    const monthTx = generateMonthTransactions(i);
    allTransactions.push(...monthTx);
  }

  // 4. Insère les transactions
  for (const tx of allTransactions) {
    await prisma.transaction.create({
      data: {
        userId: user.id,
        date: tx.date,
        label: tx.label,
        amount: tx.amount,
        type: tx.type,
        category: tx.category,
        isRecurring: tx.isRecurring,
      },
    });
  }
  console.log(`✅ ${allTransactions.length} transactions créées (6 mois)`);

  // 5. Insère les budgets
  for (const budget of mockBudgets) {
    await prisma.budget.create({
      data: {
        userId: user.id,
        category: budget.category,
        amountMonthly: budget.amountMonthly,
      },
    });
  }
  console.log(`✅ ${mockBudgets.length} budgets créés`);

  // 6. Résumé des données
  const summary = await prisma.transaction.aggregate({
    where: { userId: user.id },
    _sum: { amount: true },
    _count: true,
  });

  console.log('\n📊 Résumé:');
  console.log(`   - Transactions: ${summary._count}`);
  console.log(`   - Solde total: ${summary._sum.amount?.toFixed(2)} €`);

  console.log('\n🎉 Seeding terminé!');
  console.log(`\n📋 Pour tester, utilisez userId: "${user.id}"`);
}

// Exécute le seed
seed()
  .catch((e) => {
    console.error('❌ Erreur lors du seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
