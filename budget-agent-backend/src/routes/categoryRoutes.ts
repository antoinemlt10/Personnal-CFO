import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

// Catégories par défaut (système)
const DEFAULT_CATEGORIES = [
  { name: 'loyer', icon: '🏠', color: '#3B82F6' },
  { name: 'courses', icon: '🛒', color: '#10B981' },
  { name: 'restaurants', icon: '🍽️', color: '#F59E0B' },
  { name: 'transport', icon: '🚗', color: '#EAB308' },
  { name: 'abonnements', icon: '📺', color: '#8B5CF6' },
  { name: 'sante', icon: '💊', color: '#EF4444' },
  { name: 'loisirs', icon: '🎮', color: '#EC4899' },
  { name: 'autres', icon: '📦', color: '#6B7280' },
];

/**
 * Initialise les catégories par défaut pour un utilisateur
 */
async function initializeDefaultCategories(userId: string): Promise<void> {
  const existingCategories = await prisma.category.findMany({
    where: { userId },
  });

  if (existingCategories.length === 0) {
    await prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map((cat) => ({
        userId,
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        isDefault: true,
      })),
    });
  }
}

/**
 * GET /api/categories
 * Liste toutes les catégories d'un utilisateur (défaut + personnalisées)
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Initialise les catégories par défaut si nécessaire
    await initializeDefaultCategories(userId);

    // Récupère toutes les catégories
    const categories = await prisma.category.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });

    // Compte le nombre de transactions par catégorie
    const categoriesWithCount = await Promise.all(
      categories.map(async (cat) => {
        const transactionCount = await prisma.transaction.count({
          where: { userId, category: cat.name },
        });
        return {
          ...cat,
          transactionCount,
        };
      })
    );

    res.json({
      categories: categoriesWithCount,
    });
  } catch (error) {
    console.error('Erreur GET /categories:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * POST /api/categories
 * Crée une nouvelle catégorie personnalisée
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { userId, name, icon, color } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'name requis' });
    }

    const normalizedName = name.toLowerCase().trim();

    // Vérifie si la catégorie existe déjà
    const existing = await prisma.category.findUnique({
      where: { userId_name: { userId, name: normalizedName } },
    });

    if (existing) {
      return res.status(400).json({ error: 'Cette catégorie existe déjà' });
    }

    // Crée la catégorie
    const category = await prisma.category.create({
      data: {
        userId,
        name: normalizedName,
        icon: icon || '📦',
        color: color || '#6B7280',
        isDefault: false,
      },
    });

    res.status(201).json({
      success: true,
      category,
    });
  } catch (error) {
    console.error('Erreur POST /categories:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * PUT /api/categories/:id
 * Modifie une catégorie (nom, icône, couleur)
 */
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, icon, color } = req.body;

    // Vérifie que la catégorie existe
    const existing = await prisma.category.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Catégorie non trouvée' });
    }

    // Prépare les données à mettre à jour
    const updateData: { name?: string; icon?: string; color?: string } = {};
    if (name) updateData.name = name.toLowerCase().trim();
    if (icon) updateData.icon = icon;
    if (color) updateData.color = color;

    // Met à jour la catégorie
    const category = await prisma.category.update({
      where: { id },
      data: updateData,
    });

    // Si le nom a changé, met à jour les transactions associées
    if (name && name !== existing.name) {
      await prisma.transaction.updateMany({
        where: { userId: existing.userId, category: existing.name },
        data: { category: name.toLowerCase().trim() },
      });
    }

    res.json({
      success: true,
      category,
    });
  } catch (error) {
    console.error('Erreur PUT /categories/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * DELETE /api/categories/:id
 * Supprime une catégorie personnalisée (les catégories système ne peuvent pas être supprimées)
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const fallbackCategory = req.query.fallback as string || 'autres';

    // Vérifie que la catégorie existe
    const existing = await prisma.category.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Catégorie non trouvée' });
    }

    if (existing.isDefault) {
      return res.status(400).json({ error: 'Impossible de supprimer une catégorie système' });
    }

    // Réassigne les transactions à la catégorie de fallback
    await prisma.transaction.updateMany({
      where: { userId: existing.userId, category: existing.name },
      data: { category: fallbackCategory },
    });

    // Supprime la catégorie
    await prisma.category.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Catégorie supprimée',
    });
  } catch (error) {
    console.error('Erreur DELETE /categories/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * POST /api/categories/merge
 * Fusionne plusieurs catégories en une seule
 */
router.post('/merge', async (req: Request, res: Response) => {
  try {
    const { userId, sourceCategories, targetCategory } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    if (!Array.isArray(sourceCategories) || sourceCategories.length === 0) {
      return res.status(400).json({ error: 'sourceCategories requis (array non vide)' });
    }

    if (!targetCategory || typeof targetCategory !== 'string') {
      return res.status(400).json({ error: 'targetCategory requis' });
    }

    const normalizedTarget = targetCategory.toLowerCase().trim();

    // Vérifie que la catégorie cible existe ou la crée
    let target = await prisma.category.findUnique({
      where: { userId_name: { userId, name: normalizedTarget } },
    });

    if (!target) {
      target = await prisma.category.create({
        data: {
          userId,
          name: normalizedTarget,
          icon: '📦',
          color: '#6B7280',
          isDefault: false,
        },
      });
    }

    // Réassigne toutes les transactions des catégories sources vers la cible
    const normalizedSources = sourceCategories.map((c: string) => c.toLowerCase().trim());

    await prisma.transaction.updateMany({
      where: {
        userId,
        category: { in: normalizedSources },
      },
      data: { category: normalizedTarget },
    });

    // Supprime les catégories sources (sauf si c'est une catégorie système)
    await prisma.category.deleteMany({
      where: {
        userId,
        name: { in: normalizedSources },
        isDefault: false,
      },
    });

    res.json({
      success: true,
      message: `${sourceCategories.length} catégorie(s) fusionnée(s) vers "${normalizedTarget}"`,
      targetCategory: target,
    });
  } catch (error) {
    console.error('Erreur POST /categories/merge:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
