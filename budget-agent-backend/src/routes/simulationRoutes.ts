import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

// ==========================================
// FAKE DATA MODE FOR DEMO
// ==========================================
const USE_FAKE_DATA = true;

// Fake data storage (in-memory for demo)
const FAKE_SIMULATIONS: Array<{
  id: string;
  userId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  categories: Array<{
    name: string;
    recommended: number;
    simulated: number;
    difference: number;
  }>;
  metadata: {
    totalRecommended: number;
    totalSimulated: number;
    totalSavings: number;
    salary?: number;
    location?: string;
    templateType?: string;
    notes?: string;
  };
}> = [];

/**
 * POST /api/simulations
 * Crée une nouvelle simulation budgétaire
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { userId, name, categories, metadata } = req.body;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'name est requis' });
    }

    if (!categories || !Array.isArray(categories) || categories.length === 0) {
      return res.status(400).json({ error: 'categories est requis et doit être un tableau non vide' });
    }

    if (!metadata || typeof metadata !== 'object') {
      return res.status(400).json({ error: 'metadata est requis' });
    }

    const now = new Date().toISOString();
    const simulation = {
      id: `sim-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      userId,
      name: name.trim(),
      createdAt: now,
      updatedAt: now,
      categories,
      metadata,
    };

    if (USE_FAKE_DATA) {
      FAKE_SIMULATIONS.push(simulation);
      console.log(`[Simulations] FAKE MODE: Saved simulation "${name}" for user ${userId}`);
      return res.json({ simulation });
    }

    // TODO: Implémenter avec Prisma quand USE_FAKE_DATA = false
    // const result = await prisma.budgetSimulation.create({
    //   data: {
    //     userId,
    //     name: name.trim(),
    //     categories: JSON.stringify(categories),
    //     metadata: JSON.stringify(metadata),
    //   },
    // });
    // return res.json({ simulation: result });

    return res.json({ simulation });
  } catch (error) {
    console.error('Erreur POST /api/simulations:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erreur interne';
    return res.status(500).json({ error: errorMessage });
  }
});

/**
 * GET /api/simulations
 * Récupère toutes les simulations d'un utilisateur
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    if (USE_FAKE_DATA) {
      const userSimulations = FAKE_SIMULATIONS.filter(s => s.userId === userId);
      console.log(`[Simulations] FAKE MODE: Returning ${userSimulations.length} simulations for user ${userId}`);
      return res.json({ simulations: userSimulations });
    }

    // TODO: Implémenter avec Prisma quand USE_FAKE_DATA = false
    // const simulations = await prisma.budgetSimulation.findMany({
    //   where: { userId },
    //   orderBy: { createdAt: 'desc' },
    // });
    // return res.json({ simulations });

    return res.json({ simulations: [] });
  } catch (error) {
    console.error('Erreur GET /api/simulations:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erreur interne';
    return res.status(500).json({ error: errorMessage });
  }
});

/**
 * GET /api/simulations/:id
 * Récupère une simulation spécifique
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    if (USE_FAKE_DATA) {
      const simulation = FAKE_SIMULATIONS.find(s => s.id === id && s.userId === userId);
      if (!simulation) {
        return res.status(404).json({ error: 'Simulation non trouvée' });
      }
      return res.json({ simulation });
    }

    // TODO: Implémenter avec Prisma
    return res.status(404).json({ error: 'Simulation non trouvée' });
  } catch (error) {
    console.error('Erreur GET /api/simulations/:id:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erreur interne';
    return res.status(500).json({ error: errorMessage });
  }
});

/**
 * DELETE /api/simulations/:id
 * Supprime une simulation
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    if (USE_FAKE_DATA) {
      const index = FAKE_SIMULATIONS.findIndex(s => s.id === id && s.userId === userId);
      if (index === -1) {
        return res.status(404).json({ error: 'Simulation non trouvée' });
      }
      FAKE_SIMULATIONS.splice(index, 1);
      console.log(`[Simulations] FAKE MODE: Deleted simulation ${id} for user ${userId}`);
      return res.json({ success: true });
    }

    // TODO: Implémenter avec Prisma
    return res.json({ success: true });
  } catch (error) {
    console.error('Erreur DELETE /api/simulations/:id:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erreur interne';
    return res.status(500).json({ error: errorMessage });
  }
});

export default router;
