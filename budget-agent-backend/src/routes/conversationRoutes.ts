import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

// ==========================================
// FAKE DATA MODE FOR DEMO
// ==========================================
const USE_FAKE_DATA = process.env.USE_FAKE_DATA === 'true' || true; // Par défaut true pour la démo

/**
 * POST /api/conversations
 * Crée une nouvelle conversation pour un utilisateur
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const { userId, title } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // FAKE DATA MODE - retourne une conversation simulée
    if (USE_FAKE_DATA) {
      const fakeId = `conv-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      const fakeConversation = {
        id: fakeId,
        userId,
        title: title || 'Nouvelle conversation',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      console.log(`[Conversations] FAKE MODE: Created conversation ${fakeId} with title "${fakeConversation.title}"`);

      return res.status(201).json({
        success: true,
        conversation: fakeConversation,
      });
    }

    // Mode réel : crée dans la DB
    const conversation = await prisma.conversation.create({
      data: {
        userId,
        title: title || 'Nouvelle conversation',
      },
    });

    res.status(201).json({
      success: true,
      conversation,
    });
  } catch (error) {
    console.error('Erreur POST /conversations:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/conversations
 * Liste toutes les conversations d'un utilisateur
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;
    const limit = parseInt(req.query.limit as string) || 50;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // FAKE DATA MODE - retourne des conversations depuis localStorage côté client
    // Le frontend gérera la persistance en localStorage
    if (USE_FAKE_DATA) {
      console.log(`[Conversations] FAKE MODE: Returning empty list (frontend will use localStorage)`);
      return res.json({
        conversations: [],
      });
    }

    // Mode réel : récupère depuis la DB
    const conversations = await prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: limit,
      include: {
        messages: {
          take: 1,
          orderBy: { createdAt: 'asc' },
          select: {
            content: true,
            role: true,
          },
        },
        _count: {
          select: { messages: true },
        },
      },
    });

    // Formater pour inclure un preview du premier message
    const formatted = conversations.map((conv) => ({
      id: conv.id,
      title: conv.title,
      createdAt: conv.createdAt,
      updatedAt: conv.updatedAt,
      preview: conv.messages[0]?.content?.slice(0, 100) || null,
      messageCount: conv._count.messages,
    }));

    res.json({
      conversations: formatted,
    });
  } catch (error) {
    console.error('Erreur GET /conversations:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * GET /api/conversations/:id
 * Récupère une conversation avec tous ses messages
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation non trouvée' });
    }

    res.json({
      conversation,
    });
  } catch (error) {
    console.error('Erreur GET /conversations/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * PATCH /api/conversations/:id
 * Met à jour le titre d'une conversation
 */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'title requis' });
    }

    // FAKE DATA MODE - simule la mise à jour
    if (USE_FAKE_DATA) {
      console.log(`[Conversations] FAKE MODE: Would update conversation ${id} title to "${title}"`);
      const fakeConversation = {
        id,
        title,
        updatedAt: new Date().toISOString(),
      };
      return res.json({
        success: true,
        conversation: fakeConversation,
      });
    }

    // Mode réel : met à jour dans la DB
    const conversation = await prisma.conversation.update({
      where: { id },
      data: { title },
    });

    res.json({
      success: true,
      conversation,
    });
  } catch (error) {
    console.error('Erreur PATCH /conversations/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * DELETE /api/conversations/:id
 * Supprime une conversation et tous ses messages
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await prisma.conversation.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Conversation supprimée',
    });
  } catch (error) {
    console.error('Erreur DELETE /conversations/:id:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

/**
 * POST /api/conversations/:id/messages
 * Ajoute un message à une conversation (utilisé en interne)
 */
router.post('/:id/messages', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { role, content } = req.body;

    if (!role || !content) {
      return res.status(400).json({ error: 'role et content requis' });
    }

    const message = await prisma.message.create({
      data: {
        conversationId: id,
        role,
        content,
      },
    });

    // Met à jour updatedAt de la conversation
    await prisma.conversation.update({
      where: { id },
      data: { updatedAt: new Date() },
    });

    res.status(201).json({
      success: true,
      message,
    });
  } catch (error) {
    console.error('Erreur POST /conversations/:id/messages:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
