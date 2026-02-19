import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

// ==========================================
// FAKE DATA FOR DEMO - Février 2026
// ==========================================
const USE_FAKE_DATA = true;

// Types pour les templates de budget
interface BudgetTemplate {
  name: string;
  type: 'conservative' | 'balanced' | 'ambitious';
  description: string;
  allocation: {
    loyer: number;
    courses: number;
    transport: number;
    abonnements: number;
    restaurants: number;
    loisirs: number;
    epargne: number;
    autres: number;
  };
}

// Templates prédéfinis (pourcentages du revenu net)
const BUDGET_TEMPLATES: BudgetTemplate[] = [
  {
    name: 'Conservateur',
    type: 'conservative',
    description: 'Priorité à la sécurité financière',
    allocation: {
      loyer: 35,
      courses: 15,
      transport: 10,
      abonnements: 5,
      restaurants: 5,
      loisirs: 5,
      epargne: 15,
      autres: 10,
    },
  },
  {
    name: 'Équilibré',
    type: 'balanced',
    description: 'Un bon équilibre vie/épargne',
    allocation: {
      loyer: 33,
      courses: 12,
      transport: 8,
      abonnements: 5,
      restaurants: 8,
      loisirs: 9,
      epargne: 15,
      autres: 10,
    },
  },
  {
    name: 'Ambitieux',
    type: 'ambitious',
    description: 'Maximiser l\'épargne',
    allocation: {
      loyer: 30,
      courses: 10,
      transport: 5,
      abonnements: 3,
      restaurants: 5,
      loisirs: 7,
      epargne: 30,
      autres: 10,
    },
  },
];

// Coefficients selon la localisation
const LOCATION_COEFFICIENTS: Record<string, Record<string, number>> = {
  paris: {
    loyer: 1.5,    // Loyer 50% plus cher à Paris
    transport: 0.8, // Moins besoin de voiture
    courses: 1.1,
    restaurants: 1.2,
  },
  province: {
    loyer: 1.0,
    transport: 1.0,
    courses: 1.0,
    restaurants: 1.0,
  },
  other: {
    loyer: 0.8,
    transport: 1.2,
    courses: 0.95,
    restaurants: 0.9,
  },
};

// Moyennes nationales INSEE (estimations simplifiées par tranche de revenu)
const NATIONAL_AVERAGES: Record<string, Record<string, number>> = {
  '1500': { loyer: 500, courses: 250, transport: 150, abonnements: 50, restaurants: 80, loisirs: 100, epargne: 50 },
  '2000': { loyer: 600, courses: 280, transport: 180, abonnements: 60, restaurants: 100, loisirs: 120, epargne: 100 },
  '2500': { loyer: 700, courses: 300, transport: 200, abonnements: 70, restaurants: 130, loisirs: 150, epargne: 200 },
  '3000': { loyer: 800, courses: 330, transport: 220, abonnements: 80, restaurants: 160, loisirs: 180, epargne: 300 },
  '3500': { loyer: 900, courses: 350, transport: 240, abonnements: 90, restaurants: 190, loisirs: 210, epargne: 400 },
  '4000': { loyer: 1000, courses: 380, transport: 260, abonnements: 100, restaurants: 220, loisirs: 250, epargne: 500 },
  '5000': { loyer: 1200, courses: 420, transport: 300, abonnements: 120, restaurants: 280, loisirs: 320, epargne: 700 },
  '7000': { loyer: 1500, courses: 500, transport: 350, abonnements: 150, restaurants: 380, loisirs: 450, epargne: 1000 },
  '10000': { loyer: 2000, courses: 600, transport: 400, abonnements: 200, restaurants: 500, loisirs: 600, epargne: 1500 },
};

/**
 * Calcule le budget recommandé selon un template et les paramètres
 */
function calculateBudgetFromTemplate(
  salary: number,
  templateType: string,
  location: string
): Record<string, number> {
  const template = BUDGET_TEMPLATES.find((t) => t.type === templateType) || BUDGET_TEMPLATES[1];
  const locationCoef = LOCATION_COEFFICIENTS[location] || LOCATION_COEFFICIENTS.province;

  const budget: Record<string, number> = {};
  for (const [category, percentage] of Object.entries(template.allocation)) {
    const baseAmount = (salary * percentage) / 100;
    const coef = locationCoef[category] || 1;
    budget[category] = Math.round(baseAmount * coef);
  }

  return budget;
}

/**
 * Trouve les moyennes nationales les plus proches du salaire
 */
function getNationalAverages(salary: number): Record<string, number> {
  const brackets = Object.keys(NATIONAL_AVERAGES).map(Number).sort((a, b) => a - b);
  let closestBracket = brackets[0];

  for (const bracket of brackets) {
    if (Math.abs(bracket - salary) < Math.abs(closestBracket - salary)) {
      closestBracket = bracket;
    }
  }

  return NATIONAL_AVERAGES[String(closestBracket)];
}

/**
 * GET /api/simulator/templates
 * Retourne les templates de budget disponibles
 */
router.get('/templates', async (req: Request, res: Response) => {
  try {
    const salary = Number(req.query.salary) || 2500;
    const location = (req.query.location as string) || 'province';

    const templates = BUDGET_TEMPLATES.map((template) => {
      const budget = calculateBudgetFromTemplate(salary, template.type, location);
      const total = Object.values(budget).reduce((sum, val) => sum + val, 0);

      return {
        ...template,
        budget,
        total,
        savingsAmount: budget.epargne,
        savingsRate: Math.round((budget.epargne / salary) * 100),
      };
    });

    res.json({
      salary,
      location,
      templates,
    });
  } catch (error) {
    console.error('Erreur GET /simulator/templates:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/simulator/comparison
 * Compare le budget actuel avec les templates et moyennes nationales
 */
router.get('/comparison', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;
    const salary = Number(req.query.salary) || 2500;
    const location = (req.query.location as string) || 'province';
    const templateType = (req.query.templateType as string) || (req.query.template as string) || 'balanced';

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // FAKE DATA MODE - retourne des données de démo basées sur le salaire
    if (USE_FAKE_DATA) {
      console.log('[Simulator API] Returning FAKE comparison for demo - salary:', salary);
      const recommendedBudget = calculateBudgetFromTemplate(salary, templateType, location);

      // Fake current spending based on salary (légèrement différent du recommandé)
      const fakeCurrentSpending: Record<string, number> = {
        loyer: Math.round(recommendedBudget.loyer * 1.05),
        courses: Math.round(recommendedBudget.courses * 0.95),
        transport: Math.round(recommendedBudget.transport * 1.15),
        abonnements: Math.round(recommendedBudget.abonnements * 1.3),
        restaurants: Math.round(recommendedBudget.restaurants * 1.25),
        loisirs: Math.round(recommendedBudget.loisirs * 1.1),
        epargne: Math.round(recommendedBudget.epargne * 0.8),
        autres: Math.round(recommendedBudget.autres * 1.0),
      };

      const categoriesList = ['loyer', 'courses', 'transport', 'abonnements', 'restaurants', 'loisirs', 'epargne', 'autres'];
      const categories = categoriesList.map((category) => {
        const recommended = recommendedBudget[category] || 0;
        const current = fakeCurrentSpending[category] || 0;
        return {
          category,
          recommended,
          current,
          difference: current - recommended,
        };
      });

      return res.json({
        salary,
        location,
        templateType,
        categories,
      });
    }

    // Récupère les budgets actuels de l'utilisateur
    const userBudgets = await prisma.budget.findMany({
      where: { userId },
    });

    // Calcule les dépenses réelles du mois en cours
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startOfMonth, lte: endOfMonth },
        type: 'debit',
      },
    });

    // Agrège les dépenses par catégorie
    const actualSpending: Record<string, number> = {};
    for (const tx of transactions) {
      const cat = tx.category.toLowerCase();
      actualSpending[cat] = (actualSpending[cat] || 0) + Math.abs(tx.amount);
    }

    // Calcule le budget recommandé
    const recommendedBudget = calculateBudgetFromTemplate(salary, templateType, location);

    // Construit la comparaison - format adapté au frontend
    const categoriesList = ['loyer', 'courses', 'transport', 'abonnements', 'restaurants', 'loisirs', 'epargne', 'autres'];
    const categories = categoriesList.map((category) => {
      const recommended = recommendedBudget[category] || 0;
      const current = actualSpending[category] || 0;

      return {
        category,
        recommended,
        current,
        difference: current - recommended,
      };
    });

    res.json({
      salary,
      location,
      templateType,
      categories,
    });
  } catch (error) {
    console.error('Erreur GET /simulator/comparison:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * POST /api/simulator/apply-template
 * Applique un template de budget (crée/met à jour les budgets)
 */
router.post('/apply-template', async (req: Request, res: Response) => {
  try {
    const { userId, salary, location, templateType } = req.body;

    if (!userId || !salary || !templateType) {
      return res.status(400).json({ error: 'userId, salary et templateType requis' });
    }

    const budget = calculateBudgetFromTemplate(salary, templateType, location || 'province');

    // Crée ou met à jour les budgets pour chaque catégorie
    const results = [];
    for (const [category, amount] of Object.entries(budget)) {
      const result = await prisma.budget.upsert({
        where: {
          userId_category: { userId, category },
        },
        update: {
          amountMonthly: amount,
        },
        create: {
          userId,
          category,
          amountMonthly: amount,
        },
      });
      results.push(result);
    }

    res.json({
      message: 'Template appliqué avec succès',
      budgetsCreated: results.length,
      budgets: results,
    });
  } catch (error) {
    console.error('Erreur POST /simulator/apply-template:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * POST /api/simulator/simulate
 * Simule un scénario what-if
 */
router.post('/simulate', async (req: Request, res: Response) => {
  try {
    const { userId, budgetChanges, changes, durationMonths = 12 } = req.body;
    const effectiveChanges = budgetChanges || changes;

    if (!userId || !effectiveChanges) {
      return res.status(400).json({ error: 'userId et budgetChanges requis' });
    }

    // FAKE DATA MODE
    if (USE_FAKE_DATA) {
      console.log('[Simulator API] Returning FAKE simulation for demo');

      // Calcul basé sur les changements
      let totalChange = 0;
      for (const [, change] of Object.entries(effectiveChanges)) {
        totalChange += Number(change) || 0;
      }

      // Si totalChange est négatif, on économise; sinon on dépense plus
      const monthlyImpact = -totalChange; // Négatif si dépense, positif si économie
      const yearlyImpact = monthlyImpact * 12;
      const projectedSavings = 500 + monthlyImpact; // Base savings + impact
      const projectedWealth = 15000 + (projectedSavings * durationMonths);

      return res.json({
        monthlyImpact,
        yearlyImpact,
        projectedSavings: Math.max(0, projectedSavings),
        projectedWealth: Math.max(0, projectedWealth),
        goalImpacts: [
          {
            goalId: 'goal-1',
            goalTitle: 'Vacances été 2026',
            currentMonthsToGoal: 8,
            newMonthsToGoal: monthlyImpact > 0 ? 6 : 10,
            monthsSaved: monthlyImpact > 0 ? 2 : -2,
          },
          {
            goalId: 'goal-2',
            goalTitle: 'Fonds d\'urgence',
            currentMonthsToGoal: 12,
            newMonthsToGoal: monthlyImpact > 0 ? 9 : 15,
            monthsSaved: monthlyImpact > 0 ? 3 : -3,
          },
        ],
      });
    }

    // Récupère les données actuelles
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startOfMonth, lte: endOfMonth },
      },
    });

    // Calcule la situation actuelle
    let currentIncome = 0;
    let currentExpenses = 0;
    const expensesByCategory: Record<string, number> = {};

    for (const tx of transactions) {
      if (tx.type === 'credit' || tx.amount > 0) {
        currentIncome += Math.abs(tx.amount);
      } else {
        currentExpenses += Math.abs(tx.amount);
        const cat = tx.category.toLowerCase();
        expensesByCategory[cat] = (expensesByCategory[cat] || 0) + Math.abs(tx.amount);
      }
    }

    const currentMonthlySavings = currentIncome - currentExpenses;

    // Applique les changements du scénario
    let newExpenses = currentExpenses;
    const newExpensesByCategory = { ...expensesByCategory };

    for (const [category, change] of Object.entries(effectiveChanges)) {
      const changeAmount = Number(change);
      const currentAmount = expensesByCategory[category.toLowerCase()] || 0;

      if (typeof change === 'string' && change.endsWith('%')) {
        // Changement en pourcentage
        const percent = parseFloat(change) / 100;
        const delta = currentAmount * percent;
        newExpensesByCategory[category.toLowerCase()] = currentAmount + delta;
        newExpenses += delta;
      } else {
        // Changement absolu - c'est un ajustement (positif = dépense plus, négatif = dépense moins)
        newExpenses += changeAmount;
        newExpensesByCategory[category.toLowerCase()] = Math.max(0, currentAmount + changeAmount);
      }
    }

    const newMonthlySavings = currentIncome - newExpenses;
    const savingsDifference = newMonthlySavings - currentMonthlySavings;

    // Projections sur la durée
    const projections = [];
    let cumulativeCurrent = 0;
    let cumulativeNew = 0;

    for (let month = 1; month <= durationMonths; month++) {
      cumulativeCurrent += currentMonthlySavings;
      cumulativeNew += newMonthlySavings;

      projections.push({
        month,
        currentSavings: Math.round(cumulativeCurrent),
        newSavings: Math.round(cumulativeNew),
        difference: Math.round(cumulativeNew - cumulativeCurrent),
      });
    }

    // Impact sur les objectifs
    const goals = await prisma.goal.findMany({
      where: { userId, status: 'active' },
    });

    const goalImpacts = goals.map((goal) => {
      const remaining = Number(goal.targetAmount) - Number(goal.currentAmount);
      const monthsCurrentRate = currentMonthlySavings > 0 ? Math.ceil(remaining / currentMonthlySavings) : Infinity;
      const monthsNewRate = newMonthlySavings > 0 ? Math.ceil(remaining / newMonthlySavings) : Infinity;

      return {
        goalId: goal.id,
        goalTitle: goal.title,
        remaining,
        monthsCurrentRate: monthsCurrentRate === Infinity ? null : monthsCurrentRate,
        monthsNewRate: monthsNewRate === Infinity ? null : monthsNewRate,
        monthsSaved: monthsCurrentRate !== Infinity && monthsNewRate !== Infinity
          ? monthsCurrentRate - monthsNewRate
          : null,
      };
    });

    // Format attendu par le frontend
    res.json({
      monthlyImpact: savingsDifference,
      yearlyImpact: savingsDifference * 12,
      projectedSavings: newMonthlySavings,
      projectedWealth: newMonthlySavings * durationMonths,
      goalImpacts: goalImpacts.map((g) => ({
        goalId: g.goalId,
        goalTitle: g.goalTitle,
        currentMonthsToGoal: g.monthsCurrentRate || 0,
        newMonthsToGoal: g.monthsNewRate || 0,
        monthsSaved: g.monthsSaved || 0,
      })),
    });
  } catch (error) {
    console.error('Erreur POST /simulator/simulate:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/simulator/scenarios
 * Liste les scénarios sauvegardés
 */
router.get('/scenarios', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    const scenarios = await prisma.simulationScenario.findMany({
      where: { userId, isActive: true },
      orderBy: { updatedAt: 'desc' },
    });

    res.json({
      scenarios: scenarios.map((s: {
        baseSalary: unknown;
        projectedSavings: unknown;
        projectedWealth: unknown;
        [key: string]: unknown;
      }) => ({
        ...s,
        baseSalary: Number(s.baseSalary),
        projectedSavings: s.projectedSavings ? Number(s.projectedSavings) : null,
        projectedWealth: s.projectedWealth ? Number(s.projectedWealth) : null,
      })),
    });
  } catch (error) {
    console.error('Erreur GET /simulator/scenarios:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * POST /api/simulator/scenarios
 * Sauvegarde un nouveau scénario
 */
router.post('/scenarios', async (req: Request, res: Response) => {
  try {
    const {
      userId,
      name,
      description,
      baseSalary,
      location,
      templateType,
      budgetChanges,
      durationMonths,
      projectedSavings,
      projectedWealth,
    } = req.body;

    if (!userId || !name || !baseSalary || !budgetChanges) {
      return res.status(400).json({ error: 'userId, name, baseSalary et budgetChanges requis' });
    }

    const scenario = await prisma.simulationScenario.create({
      data: {
        userId,
        name,
        description,
        baseSalary,
        location: location || 'province',
        templateType,
        budgetChanges,
        durationMonths: durationMonths || 12,
        projectedSavings,
        projectedWealth,
      },
    });

    res.status(201).json({
      message: 'Scénario sauvegardé',
      scenario: {
        ...scenario,
        baseSalary: Number(scenario.baseSalary),
        projectedSavings: scenario.projectedSavings ? Number(scenario.projectedSavings) : null,
        projectedWealth: scenario.projectedWealth ? Number(scenario.projectedWealth) : null,
      },
    });
  } catch (error) {
    console.error('Erreur POST /simulator/scenarios:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * DELETE /api/simulator/scenarios/:id
 * Supprime (archive) un scénario
 */
router.delete('/scenarios/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.simulationScenario.update({
      where: { id },
      data: { isActive: false },
    });

    res.json({ message: 'Scénario supprimé' });
  } catch (error) {
    console.error('Erreur DELETE /simulator/scenarios:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/simulator/national-averages
 * Retourne les moyennes nationales pour comparaison
 */
router.get('/national-averages', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;
    const salary = Number(req.query.salary) || 2500;
    const location = (req.query.location as string) || 'province';

    const averages = getNationalAverages(salary);
    const locationCoef = LOCATION_COEFFICIENTS[location] || LOCATION_COEFFICIENTS.province;

    // Ajuste les moyennes selon la localisation
    const adjustedAverages: Record<string, number> = {};
    for (const [category, amount] of Object.entries(averages)) {
      const coef = locationCoef[category] || 1;
      adjustedAverages[category] = Math.round(amount * coef);
    }

    // FAKE DATA MODE - crée des données utilisateur fictives
    if (USE_FAKE_DATA) {
      console.log('[Simulator API] Returning FAKE national averages for demo');

      const fakeUserSpending: Record<string, number> = {
        loyer: Math.round(adjustedAverages.loyer * 1.1),
        courses: Math.round(adjustedAverages.courses * 0.9),
        transport: Math.round(adjustedAverages.transport * 1.2),
        abonnements: Math.round(adjustedAverages.abonnements * 1.4),
        restaurants: Math.round(adjustedAverages.restaurants * 1.3),
        loisirs: Math.round(adjustedAverages.loisirs * 1.15),
        epargne: Math.round(adjustedAverages.epargne * 0.7),
      };

      const comparisons = Object.entries(adjustedAverages).map(([category, average]) => {
        const userAmount = fakeUserSpending[category] || average;
        const difference = userAmount - average;
        const percentDiff = average > 0 ? Math.round((difference / average) * 100) : 0;

        return {
          category,
          average,
          userAmount,
          difference,
          percentDiff,
        };
      });

      return res.json({
        salary,
        location,
        comparisons,
        source: 'Estimations basées sur données INSEE 2023',
      });
    }

    // Mode réel - récupère les vraies dépenses utilisateur
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const transactions = userId ? await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startOfMonth, lte: endOfMonth },
        type: 'debit',
      },
    }) : [];

    const userSpending: Record<string, number> = {};
    for (const tx of transactions) {
      const cat = tx.category.toLowerCase();
      userSpending[cat] = (userSpending[cat] || 0) + Math.abs(tx.amount);
    }

    const comparisons = Object.entries(adjustedAverages).map(([category, average]) => {
      const userAmount = userSpending[category] || 0;
      const difference = userAmount - average;
      const percentDiff = average > 0 ? Math.round((difference / average) * 100) : 0;

      return {
        category,
        average,
        userAmount,
        difference,
        percentDiff,
      };
    });

    res.json({
      salary,
      location,
      comparisons,
      source: 'Estimations basées sur données INSEE 2023',
    });
  } catch (error) {
    console.error('Erreur GET /simulator/national-averages:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/simulator/quick-scenarios
 * Retourne les scénarios prédéfinis rapides
 */
router.get('/quick-scenarios', async (req: Request, res: Response) => {
  try {
    const quickScenarios = [
      {
        id: 'reduce-restaurants',
        icon: '📉',
        name: 'Réduire mes restos de 30%',
        changes: { restaurants: -100 },
        description: 'Cuisiner plus souvent à la maison',
      },
      {
        id: 'increase-savings',
        icon: '📈',
        name: 'Augmenter mon épargne de 200€',
        changes: { epargne: 200 },
        description: 'Mettre 200€ de plus chaque mois',
      },
      {
        id: 'move-expensive',
        icon: '🏠',
        name: 'Déménager : loyer +200€',
        changes: { loyer: 200 },
        description: 'Simuler un loyer plus élevé',
      },
      {
        id: 'buy-car',
        icon: '🚗',
        name: 'Acheter une voiture : +300€',
        changes: { transport: 300 },
        description: 'Crédit auto + assurance + essence',
      },
      {
        id: 'baby',
        icon: '👶',
        name: 'Arrivée d\'un enfant : +500€',
        changes: { autres: 500 },
        description: 'Couches, nourriture, équipements',
      },
      {
        id: 'cut-subscriptions',
        icon: '📱',
        name: 'Réduire abonnements de 50%',
        changes: { abonnements: -50 },
        description: 'Annuler Netflix, Spotify, etc.',
      },
    ];

    res.json({ scenarios: quickScenarios });
  } catch (error) {
    console.error('Erreur GET /simulator/quick-scenarios:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
