/**
 * Routes API pour l'intégration Plaid
 *
 * Endpoints:
 * - POST /api/plaid/create_link_token : Crée un link_token pour Plaid Link
 * - POST /api/plaid/exchange_public_token : Échange un public_token contre un access_token
 * - GET /api/plaid/connections : Liste les connexions bancaires
 * - POST /api/plaid/sync : Synchronise les transactions
 * - GET /api/plaid/accounts/:connectionId : Récupère les comptes d'une connexion
 * - DELETE /api/plaid/disconnect/:connectionId : Déconnecte une banque
 * - POST /api/plaid/webhook : Gère les webhooks Plaid
 */

import { Router, Request, Response } from 'express';
import { plaidService } from '../services/plaidService';

const router = Router();

// Rate limiting simple (à améliorer en production avec redis)
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 30; // requêtes par minute
const RATE_WINDOW = 60 * 1000; // 1 minute

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const userLimit = rateLimitMap.get(userId);

  if (!userLimit || now > userLimit.resetTime) {
    rateLimitMap.set(userId, { count: 1, resetTime: now + RATE_WINDOW });
    return true;
  }

  if (userLimit.count >= RATE_LIMIT) {
    return false;
  }

  userLimit.count++;
  return true;
}

/**
 * GET /api/plaid/status
 * Vérifie si Plaid est configuré et retourne l'environnement
 */
router.get('/status', (req: Request, res: Response) => {
  res.json({
    configured: plaidService.isConfigured(),
    environment: plaidService.getEnvironment(),
    isSandbox: plaidService.getEnvironment() === 'sandbox',
  });
});

/**
 * POST /api/plaid/create_link_token
 * Crée un link_token pour initialiser Plaid Link côté frontend
 *
 * Body: { userId: string }
 */
router.post('/create_link_token', async (req: Request, res: Response) => {
  try {
    const { userId } = req.body;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    if (!checkRateLimit(userId)) {
      return res.status(429).json({ error: 'Trop de requêtes. Réessayez dans une minute.' });
    }

    if (!plaidService.isConfigured()) {
      return res.status(503).json({
        error: 'Plaid n\'est pas configuré',
        details: 'Vérifiez que PLAID_CLIENT_ID et PLAID_SECRET sont définis',
      });
    }

    const result = await plaidService.createLinkToken(userId);

    res.json({
      linkToken: result.linkToken,
      expiration: result.expiration,
      environment: plaidService.getEnvironment(),
    });
  } catch (error: any) {
    console.error('Erreur POST /plaid/create_link_token:', error);

    // Gère les erreurs Plaid spécifiques
    if (error.response?.data) {
      return res.status(400).json({
        error: 'Erreur Plaid',
        code: error.response.data.error_code,
        message: error.response.data.error_message,
      });
    }

    res.status(500).json({ error: 'Erreur lors de la création du link token' });
  }
});

/**
 * POST /api/plaid/exchange_public_token
 * Échange un public_token (reçu de Plaid Link) contre un access_token
 *
 * Body: { userId, publicToken, institutionId, institutionName }
 */
router.post('/exchange_public_token', async (req: Request, res: Response) => {
  try {
    const { userId, publicToken, institutionId, institutionName } = req.body;

    if (!userId || !publicToken || !institutionId || !institutionName) {
      return res.status(400).json({
        error: 'Paramètres manquants',
        required: ['userId', 'publicToken', 'institutionId', 'institutionName'],
      });
    }

    if (!checkRateLimit(userId)) {
      return res.status(429).json({ error: 'Trop de requêtes. Réessayez dans une minute.' });
    }

    const result = await plaidService.exchangePublicToken(
      userId,
      publicToken,
      institutionId,
      institutionName
    );

    res.json({
      success: true,
      connectionId: result.connectionId,
      accounts: result.accounts,
      message: `Connexion établie avec ${institutionName}`,
    });
  } catch (error: any) {
    console.error('Erreur POST /plaid/exchange_public_token:', error);

    if (error.response?.data) {
      return res.status(400).json({
        error: 'Erreur Plaid',
        code: error.response.data.error_code,
        message: error.response.data.error_message,
      });
    }

    res.status(500).json({ error: 'Erreur lors de l\'échange du token' });
  }
});

/**
 * GET /api/plaid/connections
 * Liste toutes les connexions bancaires d'un utilisateur
 *
 * Query: userId
 */
router.get('/connections', async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId est requis' });
    }

    const connections = await plaidService.getBankConnections(userId);

    res.json({
      count: connections.length,
      connections: connections.map((conn) => ({
        id: conn.id,
        institutionId: conn.institutionId,
        institutionName: conn.institutionName,
        institutionLogo: conn.institutionLogo,
        accounts: conn.accounts,
        status: conn.status,
        errorCode: conn.errorCode,
        errorMessage: conn.errorMessage,
        lastSyncAt: conn.lastSyncAt,
        transactionsSynced: conn.transactionsSynced,
        createdAt: conn.createdAt,
      })),
    });
  } catch (error) {
    console.error('Erreur GET /plaid/connections:', error);
    res.status(500).json({ error: 'Erreur lors de la récupération des connexions' });
  }
});

/**
 * POST /api/plaid/sync
 * Synchronise les transactions pour un utilisateur ou une connexion spécifique
 *
 * Body: { userId, connectionId? }
 */
router.post('/sync', async (req: Request, res: Response) => {
  try {
    const { userId, connectionId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'userId est requis' });
    }

    if (!checkRateLimit(userId)) {
      return res.status(429).json({ error: 'Trop de requêtes. Réessayez dans une minute.' });
    }

    let result;

    if (connectionId) {
      // Synchronise une connexion spécifique
      result = await plaidService.syncTransactions(connectionId);
      res.json({
        success: true,
        added: result.added,
        modified: result.modified,
        removed: result.removed,
        total: result.total,
        message: `${result.added} nouvelles transactions importées`,
      });
    } else {
      // Synchronise toutes les connexions
      result = await plaidService.syncAllUserTransactions(userId);
      res.json({
        success: true,
        totalAdded: result.totalAdded,
        totalModified: result.totalModified,
        totalRemoved: result.totalRemoved,
        connectionsSynced: result.connectionsSynced,
        errors: result.errors,
        message:
          result.errors.length === 0
            ? `${result.totalAdded} transactions importées depuis ${result.connectionsSynced} banque(s)`
            : `Synchronisation partielle: ${result.totalAdded} transactions, ${result.errors.length} erreur(s)`,
      });
    }
  } catch (error: any) {
    console.error('Erreur POST /plaid/sync:', error);

    // Gère les erreurs Plaid spécifiques
    if (error.response?.data) {
      const plaidError = error.response.data;

      // Erreur d'authentification expirée
      if (plaidError.error_code === 'ITEM_LOGIN_REQUIRED') {
        return res.status(401).json({
          error: 'Authentification requise',
          code: 'ITEM_LOGIN_REQUIRED',
          message: 'Votre connexion bancaire a expiré. Veuillez vous reconnecter.',
          requiresReauth: true,
        });
      }

      return res.status(400).json({
        error: 'Erreur Plaid',
        code: plaidError.error_code,
        message: plaidError.error_message,
      });
    }

    res.status(500).json({ error: 'Erreur lors de la synchronisation' });
  }
});

/**
 * GET /api/plaid/accounts/:connectionId
 * Récupère les comptes et soldes actuels d'une connexion
 */
router.get('/accounts/:connectionId', async (req: Request, res: Response) => {
  try {
    const { connectionId } = req.params;
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId est requis' });
    }

    const accounts = await plaidService.getAccountBalances(connectionId);

    res.json({
      connectionId,
      accounts,
      updatedAt: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error('Erreur GET /plaid/accounts:', error);

    if (error.response?.data?.error_code === 'ITEM_LOGIN_REQUIRED') {
      return res.status(401).json({
        error: 'Authentification requise',
        requiresReauth: true,
      });
    }

    res.status(500).json({ error: 'Erreur lors de la récupération des comptes' });
  }
});

/**
 * DELETE /api/plaid/disconnect/:connectionId
 * Déconnecte une banque
 *
 * Query: userId
 */
router.delete('/disconnect/:connectionId', async (req: Request, res: Response) => {
  try {
    const { connectionId } = req.params;
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: 'userId est requis' });
    }

    await plaidService.disconnectBank(connectionId, userId);

    res.json({
      success: true,
      message: 'Banque déconnectée avec succès',
    });
  } catch (error: any) {
    console.error('Erreur DELETE /plaid/disconnect:', error);

    if (error.message === 'Connexion bancaire non trouvée') {
      return res.status(404).json({ error: error.message });
    }

    res.status(500).json({ error: 'Erreur lors de la déconnexion' });
  }
});

/**
 * POST /api/plaid/webhook
 * Gère les webhooks Plaid (pour la production)
 */
router.post('/webhook', async (req: Request, res: Response) => {
  try {
    const { webhook_type, webhook_code, item_id } = req.body;

    console.log(`Webhook Plaid reçu: ${webhook_type} - ${webhook_code}`);

    // Vérifie les paramètres
    if (!webhook_type || !webhook_code || !item_id) {
      return res.status(400).json({ error: 'Webhook invalide' });
    }

    // Traite le webhook de manière asynchrone
    plaidService.handleWebhook(webhook_type, webhook_code, item_id).catch((err) => {
      console.error('Erreur traitement webhook:', err);
    });

    // Répond immédiatement (Plaid attend une réponse rapide)
    res.json({ received: true });
  } catch (error) {
    console.error('Erreur POST /plaid/webhook:', error);
    res.status(500).json({ error: 'Erreur webhook' });
  }
});

export default router;
