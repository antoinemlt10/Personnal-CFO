import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { notificationService } from '../services/notificationService';

const router = Router();
const prisma = new PrismaClient();

/**
 * GET /api/notifications
 * Liste les notifications d'un utilisateur
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;
    const unreadOnly = req.query.unreadOnly === 'true';
    const limit = parseInt(req.query.limit as string) || 20;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    const where: any = { userId };
    if (unreadOnly) {
      where.isRead = false;
    }

    const notifications = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    const unreadCount = await prisma.notification.count({
      where: { userId, isRead: false },
    });

    res.json({
      notifications,
      unreadCount,
    });
  } catch (error) {
    console.error('Erreur GET /notifications:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * PATCH /api/notifications/:id/read
 * Marque une notification comme lue
 */
router.patch('/:id/read', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const notification = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    res.json({
      success: true,
      notification,
    });
  } catch (error) {
    console.error('Erreur PATCH /notifications/:id/read:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * PATCH /api/notifications/read-all
 * Marque toutes les notifications comme lues
 */
router.patch('/read-all', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    const result = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    res.json({
      success: true,
      updated: result.count,
    });
  } catch (error) {
    console.error('Erreur PATCH /notifications/read-all:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * DELETE /api/notifications/:id
 * Supprime une notification
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.notification.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Notification supprimée',
    });
  } catch (error) {
    console.error('Erreur DELETE /notifications/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * POST /api/notifications/check-alerts
 * Déclenche manuellement la vérification des alertes pour un utilisateur
 * (utile pour les tests, sera aussi appelé par un cron job)
 */
router.post('/check-alerts', async (req: Request, res: Response) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Exécute toutes les vérifications
    await Promise.all([
      notificationService.checkBudgetAlerts(userId),
      notificationService.checkGoalDeadlines(userId),
    ]);

    res.json({
      success: true,
      message: 'Vérification des alertes terminée',
    });
  } catch (error) {
    console.error('Erreur POST /notifications/check-alerts:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
