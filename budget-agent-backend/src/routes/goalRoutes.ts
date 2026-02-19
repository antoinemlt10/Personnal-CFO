import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';

const router = Router();
const prisma = new PrismaClient();

/**
 * GET /api/goals
 * Liste les objectifs d'un utilisateur
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;
    const status = req.query.status as string || 'active';

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    const where: any = { userId };
    if (status !== 'all') {
      where.status = status;
    }

    const goals = await prisma.goal.findMany({
      where,
      orderBy: [{ status: 'asc' }, { deadline: 'asc' }, { createdAt: 'desc' }],
    });

    // Calcule le pourcentage de progression pour chaque objectif
    const goalsWithProgress = goals.map((goal) => {
      const target = Number(goal.targetAmount);
      const current = Number(goal.currentAmount);
      const progress = target > 0 ? Math.min(Math.round((current / target) * 100), 100) : 0;

      return {
        ...goal,
        targetAmount: target,
        currentAmount: current,
        progress,
      };
    });

    res.json({ goals: goalsWithProgress });
  } catch (error) {
    console.error('Erreur GET /goals:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/goals/:id
 * Récupère un objectif spécifique
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const goal = await prisma.goal.findUnique({
      where: { id },
    });

    if (!goal) {
      return res.status(404).json({ error: 'Objectif non trouvé' });
    }

    const target = Number(goal.targetAmount);
    const current = Number(goal.currentAmount);
    const progress = target > 0 ? Math.min(Math.round((current / target) * 100), 100) : 0;

    res.json({
      goal: {
        ...goal,
        targetAmount: target,
        currentAmount: current,
        progress,
      },
    });
  } catch (error) {
    console.error('Erreur GET /goals/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * POST /api/goals
 * Crée un nouvel objectif
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { userId, title, description, type, targetAmount, currency, deadline } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'title requis' });
    }

    if (!type || !['savings', 'debt', 'budget', 'custom'].includes(type)) {
      return res.status(400).json({ error: 'type invalide (savings, debt, budget, custom)' });
    }

    if (!targetAmount || isNaN(Number(targetAmount)) || Number(targetAmount) <= 0) {
      return res.status(400).json({ error: 'targetAmount doit être un nombre positif' });
    }

    const goal = await prisma.goal.create({
      data: {
        userId,
        title: title.trim(),
        description: description?.trim() || null,
        type,
        targetAmount: new Decimal(targetAmount),
        currency: currency || 'EUR',
        deadline: deadline ? new Date(deadline) : null,
        status: 'active',
      },
    });

    res.status(201).json({
      success: true,
      goal: {
        ...goal,
        targetAmount: Number(goal.targetAmount),
        currentAmount: Number(goal.currentAmount),
        progress: 0,
      },
    });
  } catch (error) {
    console.error('Erreur POST /goals:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * PUT /api/goals/:id
 * Modifie un objectif
 */
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, description, targetAmount, deadline, status } = req.body;

    const existing = await prisma.goal.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Objectif non trouvé' });
    }

    const updateData: any = {};
    if (title) updateData.title = title.trim();
    if (description !== undefined) updateData.description = description?.trim() || null;
    if (targetAmount && !isNaN(Number(targetAmount))) {
      updateData.targetAmount = new Decimal(targetAmount);
    }
    if (deadline !== undefined) {
      updateData.deadline = deadline ? new Date(deadline) : null;
    }
    if (status && ['active', 'completed', 'abandoned'].includes(status)) {
      updateData.status = status;
    }

    const goal = await prisma.goal.update({
      where: { id },
      data: updateData,
    });

    const target = Number(goal.targetAmount);
    const current = Number(goal.currentAmount);
    const progress = target > 0 ? Math.min(Math.round((current / target) * 100), 100) : 0;

    res.json({
      success: true,
      goal: {
        ...goal,
        targetAmount: target,
        currentAmount: current,
        progress,
      },
    });
  } catch (error) {
    console.error('Erreur PUT /goals/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * PATCH /api/goals/:id/progress
 * Met à jour la progression d'un objectif
 */
router.patch('/:id/progress', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { currentAmount } = req.body;

    if (currentAmount === undefined || isNaN(Number(currentAmount))) {
      return res.status(400).json({ error: 'currentAmount requis' });
    }

    const existing = await prisma.goal.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Objectif non trouvé' });
    }

    const newCurrentAmount = new Decimal(currentAmount);
    const targetAmount = Number(existing.targetAmount);
    const newCurrentAmountNum = Number(newCurrentAmount);

    // Marque automatiquement comme complété si l'objectif est atteint
    const newStatus = newCurrentAmountNum >= targetAmount ? 'completed' : existing.status;

    const goal = await prisma.goal.update({
      where: { id },
      data: {
        currentAmount: newCurrentAmount,
        status: newStatus,
      },
    });

    const progress = targetAmount > 0 ? Math.min(Math.round((newCurrentAmountNum / targetAmount) * 100), 100) : 0;

    res.json({
      success: true,
      goal: {
        ...goal,
        targetAmount,
        currentAmount: newCurrentAmountNum,
        progress,
      },
    });
  } catch (error) {
    console.error('Erreur PATCH /goals/:id/progress:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * DELETE /api/goals/:id
 * Supprime un objectif
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const existing = await prisma.goal.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Objectif non trouvé' });
    }

    await prisma.goal.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Objectif supprimé',
    });
  } catch (error) {
    console.error('Erreur DELETE /goals/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
