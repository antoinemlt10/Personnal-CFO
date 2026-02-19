import { Router, Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

// Devises supportées
const SUPPORTED_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'JPY', 'AUD'];

// Langues supportées
const SUPPORTED_LANGUAGES = ['fr', 'en', 'es', 'de', 'it', 'pt', 'zh', 'ja', 'ko', 'ar'];

// GET /api/user/profile - Récupérer le profil utilisateur
router.get('/profile', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Cherche ou crée l'utilisateur
    let user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        currency: true,
        createdAt: true,
      },
    });

    if (!user) {
      // Crée un utilisateur par défaut si inexistant
      user = await prisma.user.create({
        data: {
          id: userId,
          email: `${userId}@demo.local`,
        },
        select: {
          id: true,
          email: true,
          displayName: true,
          currency: true,
          createdAt: true,
        },
      });
    }

    res.json({ user });
  } catch (error) {
    console.error('Erreur GET /profile:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PATCH /api/user/profile - Mettre à jour le profil utilisateur
router.patch('/profile', async (req: Request, res: Response) => {
  try {
    const { userId, displayName } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Valide le displayName
    const cleanDisplayName = displayName?.trim() || null;

    if (cleanDisplayName && cleanDisplayName.length > 50) {
      return res.status(400).json({ error: 'Le nom ne peut pas dépasser 50 caractères' });
    }

    // Met à jour ou crée l'utilisateur
    const user = await prisma.user.upsert({
      where: { id: userId },
      update: { displayName: cleanDisplayName },
      create: {
        id: userId,
        email: `${userId}@demo.local`,
        displayName: cleanDisplayName,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        currency: true,
        createdAt: true,
      },
    });

    res.json({
      success: true,
      user,
    });
  } catch (error) {
    console.error('Erreur PATCH /profile:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// GET /api/user/settings - Récupérer les paramètres utilisateur
router.get('/settings', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Cherche ou crée l'utilisateur
    let user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        currency: true,
        language: true,
      },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          id: userId,
          email: `${userId}@demo.local`,
        },
        select: {
          id: true,
          email: true,
          displayName: true,
          currency: true,
          language: true,
        },
      });
    }

    res.json({
      settings: {
        currency: user.currency,
        language: user.language,
        displayName: user.displayName,
        email: user.email,
      },
      supportedCurrencies: SUPPORTED_CURRENCIES,
      supportedLanguages: SUPPORTED_LANGUAGES,
    });
  } catch (error) {
    console.error('Erreur GET /settings:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// PATCH /api/user/settings - Mettre à jour les paramètres utilisateur
router.patch('/settings', async (req: Request, res: Response) => {
  try {
    const { userId, currency, language, displayName } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId requis' });
    }

    // Valide la devise
    if (currency && !SUPPORTED_CURRENCIES.includes(currency)) {
      return res.status(400).json({
        error: `Devise non supportée. Devises acceptées: ${SUPPORTED_CURRENCIES.join(', ')}`,
      });
    }

    // Valide la langue
    if (language && !SUPPORTED_LANGUAGES.includes(language)) {
      return res.status(400).json({
        error: `Langue non supportée. Langues acceptées: ${SUPPORTED_LANGUAGES.join(', ')}`,
      });
    }

    // Prépare les données à mettre à jour
    const updateData: { currency?: string; language?: string; displayName?: string | null } = {};
    if (currency) updateData.currency = currency;
    if (language) updateData.language = language;
    if (displayName !== undefined) {
      updateData.displayName = displayName?.trim() || null;
    }

    // Met à jour ou crée l'utilisateur
    const user = await prisma.user.upsert({
      where: { id: userId },
      update: updateData,
      create: {
        id: userId,
        email: `${userId}@demo.local`,
        currency: currency || 'EUR',
        language: language || 'fr',
        displayName: displayName?.trim() || null,
      },
      select: {
        id: true,
        email: true,
        displayName: true,
        currency: true,
        language: true,
      },
    });

    res.json({
      success: true,
      settings: {
        currency: user.currency,
        language: user.language,
        displayName: user.displayName,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('Erreur PATCH /settings:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

export default router;
