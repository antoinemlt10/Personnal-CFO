/**
 * Service Plaid pour l'intégration bancaire
 *
 * Ce service gère toutes les interactions avec l'API Plaid :
 * - Création de link tokens pour initialiser Plaid Link
 * - Échange de public tokens contre des access tokens
 * - Récupération et synchronisation des transactions
 * - Gestion des comptes connectés
 */

import {
  Configuration,
  PlaidApi,
  PlaidEnvironments,
  Products,
  CountryCode,
  Transaction as PlaidTransaction,
  RemovedTransaction,
} from 'plaid';
import prisma from '../db/client';
import { encrypt, decrypt } from '../utils/encryption';

// ===== CONFIGURATION PLAID =====

const PLAID_CLIENT_ID = process.env.PLAID_CLIENT_ID;
const PLAID_SECRET = process.env.PLAID_SECRET;
const PLAID_ENV = process.env.PLAID_ENV || 'sandbox';

// Valide la configuration
if (!PLAID_CLIENT_ID || !PLAID_SECRET) {
  console.warn('⚠️ PLAID_CLIENT_ID et/ou PLAID_SECRET non configurés. L\'intégration Plaid sera désactivée.');
}

// Détermine l'environnement Plaid
const plaidEnvironment = PLAID_ENV === 'production'
  ? PlaidEnvironments.production
  : PLAID_ENV === 'development'
    ? PlaidEnvironments.development
    : PlaidEnvironments.sandbox;

// Configuration du client Plaid
const configuration = new Configuration({
  basePath: plaidEnvironment,
  baseOptions: {
    headers: {
      'PLAID-CLIENT-ID': PLAID_CLIENT_ID,
      'PLAID-SECRET': PLAID_SECRET,
      'Plaid-Version': '2020-09-14',
    },
  },
});

const plaidClient = new PlaidApi(configuration);

// ===== MAPPING DES CATÉGORIES =====

// Mappe les catégories Plaid vers nos catégories internes
const PLAID_CATEGORY_MAP: Record<string, string> = {
  // Alimentation
  'Food and Drink': 'restaurants',
  'Food and Drink > Restaurants': 'restaurants',
  'Food and Drink > Coffee Shop': 'restaurants',
  'Food and Drink > Fast Food': 'restaurants',
  'Food and Drink > Groceries': 'courses',

  // Shopping
  'Shops': 'shopping',
  'Shops > Supermarkets and Groceries': 'courses',
  'Shops > Clothing and Accessories': 'shopping',
  'Shops > Electronics': 'shopping',

  // Transport
  'Travel': 'transport',
  'Travel > Car Service': 'transport',
  'Travel > Gas Stations': 'transport',
  'Travel > Parking': 'transport',
  'Travel > Public Transportation': 'transport',
  'Travel > Airlines and Aviation Services': 'transport',

  // Logement
  'Payment > Rent': 'loyer',
  'Service > Housing': 'loyer',

  // Factures et services
  'Service': 'factures',
  'Service > Utilities': 'factures',
  'Service > Telecommunication Services': 'abonnements',
  'Service > Internet Services': 'abonnements',
  'Service > Subscription': 'abonnements',

  // Loisirs
  'Recreation': 'loisirs',
  'Recreation > Arts and Entertainment': 'loisirs',
  'Recreation > Gyms and Fitness Centers': 'loisirs',

  // Santé
  'Healthcare': 'sante',
  'Healthcare > Pharmacies': 'sante',
  'Healthcare > Medical Services and Procedures': 'sante',

  // Revenus
  'Income': 'salaire',
  'Income > Paycheck': 'salaire',
  'Transfer > Deposit': 'salaire',

  // Autres
  'Bank Fees': 'factures',
  'Transfer': 'autres',
};

/**
 * Mappe une catégorie Plaid vers notre système de catégories
 */
function mapPlaidCategory(plaidCategories: string[] | null): string {
  if (!plaidCategories || plaidCategories.length === 0) {
    return 'autres';
  }

  // Essaie de trouver une correspondance exacte d'abord
  const fullCategory = plaidCategories.join(' > ');
  if (PLAID_CATEGORY_MAP[fullCategory]) {
    return PLAID_CATEGORY_MAP[fullCategory];
  }

  // Essaie avec la catégorie principale
  const mainCategory = plaidCategories[0];
  if (PLAID_CATEGORY_MAP[mainCategory]) {
    return PLAID_CATEGORY_MAP[mainCategory];
  }

  return 'autres';
}

// ===== SERVICE CLASS =====

export class PlaidService {
  /**
   * Vérifie si Plaid est configuré
   */
  isConfigured(): boolean {
    return !!(PLAID_CLIENT_ID && PLAID_SECRET);
  }

  /**
   * Retourne l'environnement Plaid actuel
   */
  getEnvironment(): string {
    return PLAID_ENV;
  }

  /**
   * Crée un link_token pour initialiser Plaid Link côté frontend
   */
  async createLinkToken(userId: string): Promise<{ linkToken: string; expiration: string }> {
    if (!this.isConfigured()) {
      throw new Error('Plaid n\'est pas configuré. Vérifiez vos variables d\'environnement.');
    }

    const response = await plaidClient.linkTokenCreate({
      user: {
        client_user_id: userId,
      },
      client_name: 'Mon CFO AI',
      products: [Products.Transactions],
      country_codes: [CountryCode.Us, CountryCode.Fr, CountryCode.Es, CountryCode.Gb],
      language: 'fr',
      // Webhook URL pour les notifications (à configurer en production)
      // webhook: 'https://votre-domaine.com/api/plaid/webhook',
    });

    return {
      linkToken: response.data.link_token,
      expiration: response.data.expiration,
    };
  }

  /**
   * Échange un public_token contre un access_token et crée la connexion bancaire
   */
  async exchangePublicToken(
    userId: string,
    publicToken: string,
    institutionId: string,
    institutionName: string
  ): Promise<{ connectionId: string; accounts: any[] }> {
    if (!this.isConfigured()) {
      throw new Error('Plaid n\'est pas configuré.');
    }

    // Échange le public token
    const exchangeResponse = await plaidClient.itemPublicTokenExchange({
      public_token: publicToken,
    });

    const accessToken = exchangeResponse.data.access_token;
    const itemId = exchangeResponse.data.item_id;

    // Récupère les informations sur les comptes
    const accountsResponse = await plaidClient.accountsGet({
      access_token: accessToken,
    });

    const accounts = accountsResponse.data.accounts.map((account) => ({
      accountId: account.account_id,
      name: account.name,
      officialName: account.official_name,
      mask: account.mask,
      type: account.type,
      subtype: account.subtype,
      balance: {
        current: account.balances.current,
        available: account.balances.available,
        currency: account.balances.iso_currency_code || 'USD',
      },
    }));

    // Récupère le logo de l'institution si disponible
    let institutionLogo: string | null = null;
    try {
      const institutionResponse = await plaidClient.institutionsGetById({
        institution_id: institutionId,
        country_codes: [CountryCode.Us, CountryCode.Fr],
        options: {
          include_optional_metadata: true,
        },
      });
      institutionLogo = institutionResponse.data.institution.logo || null;
    } catch (error) {
      console.warn('Impossible de récupérer le logo de l\'institution:', error);
    }

    // Chiffre l'access token avant de le stocker
    const encryptedToken = encrypt(accessToken);

    // Vérifie si une connexion existe déjà pour cet item
    const existingConnection = await prisma.bankConnection.findUnique({
      where: { itemId },
    });

    let connection;
    if (existingConnection) {
      // Met à jour la connexion existante
      connection = await prisma.bankConnection.update({
        where: { id: existingConnection.id },
        data: {
          accessToken: encryptedToken,
          accounts: accounts as any,
          status: 'active',
          errorCode: null,
          errorMessage: null,
          updatedAt: new Date(),
        },
      });
    } else {
      // Crée une nouvelle connexion
      connection = await prisma.bankConnection.create({
        data: {
          userId,
          itemId,
          accessToken: encryptedToken,
          institutionId,
          institutionName,
          institutionLogo,
          accounts: accounts as any,
          status: 'active',
        },
      });
    }

    return {
      connectionId: connection.id,
      accounts,
    };
  }

  /**
   * Récupère toutes les connexions bancaires d'un utilisateur
   */
  async getBankConnections(userId: string) {
    const connections = await prisma.bankConnection.findMany({
      where: { userId },
      select: {
        id: true,
        institutionId: true,
        institutionName: true,
        institutionLogo: true,
        accounts: true,
        status: true,
        errorCode: true,
        errorMessage: true,
        lastSyncAt: true,
        transactionsSynced: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return connections;
  }

  /**
   * Synchronise les transactions depuis Plaid pour une connexion spécifique
   */
  async syncTransactions(connectionId: string): Promise<{
    added: number;
    modified: number;
    removed: number;
    total: number;
  }> {
    if (!this.isConfigured()) {
      throw new Error('Plaid n\'est pas configuré.');
    }

    // Récupère la connexion
    const connection = await prisma.bankConnection.findUnique({
      where: { id: connectionId },
    });

    if (!connection) {
      throw new Error('Connexion bancaire non trouvée');
    }

    // Déchiffre l'access token
    const accessToken = decrypt(connection.accessToken);

    let cursor = connection.cursor || undefined;
    let hasMore = true;
    let addedCount = 0;
    let modifiedCount = 0;
    let removedCount = 0;

    // Boucle de synchronisation incrémentale
    while (hasMore) {
      const response = await plaidClient.transactionsSync({
        access_token: accessToken,
        cursor,
        count: 500,
      });

      const { added, modified, removed, next_cursor, has_more } = response.data;

      // Traite les nouvelles transactions
      for (const tx of added) {
        await this.upsertTransaction(connection.userId, connectionId, tx);
        addedCount++;
      }

      // Traite les transactions modifiées
      for (const tx of modified) {
        await this.upsertTransaction(connection.userId, connectionId, tx);
        modifiedCount++;
      }

      // Supprime les transactions retirées
      for (const tx of removed) {
        await this.removeTransaction(tx);
        removedCount++;
      }

      cursor = next_cursor;
      hasMore = has_more;
    }

    // Met à jour la connexion avec le nouveau cursor
    await prisma.bankConnection.update({
      where: { id: connectionId },
      data: {
        cursor,
        lastSyncAt: new Date(),
        transactionsSynced: {
          increment: addedCount,
        },
        status: 'active',
        errorCode: null,
        errorMessage: null,
      },
    });

    return {
      added: addedCount,
      modified: modifiedCount,
      removed: removedCount,
      total: addedCount + modifiedCount,
    };
  }

  /**
   * Synchronise toutes les connexions bancaires d'un utilisateur
   */
  async syncAllUserTransactions(userId: string): Promise<{
    totalAdded: number;
    totalModified: number;
    totalRemoved: number;
    connectionsSynced: number;
    errors: string[];
  }> {
    const connections = await prisma.bankConnection.findMany({
      where: { userId, status: 'active' },
    });

    let totalAdded = 0;
    let totalModified = 0;
    let totalRemoved = 0;
    let connectionsSynced = 0;
    const errors: string[] = [];

    for (const connection of connections) {
      try {
        const result = await this.syncTransactions(connection.id);
        totalAdded += result.added;
        totalModified += result.modified;
        totalRemoved += result.removed;
        connectionsSynced++;
      } catch (error: any) {
        console.error(`Erreur sync connection ${connection.id}:`, error);
        errors.push(`${connection.institutionName}: ${error.message}`);

        // Met à jour le statut de la connexion en erreur
        await prisma.bankConnection.update({
          where: { id: connection.id },
          data: {
            status: 'error',
            errorCode: error.code || 'UNKNOWN',
            errorMessage: error.message,
          },
        });
      }
    }

    return {
      totalAdded,
      totalModified,
      totalRemoved,
      connectionsSynced,
      errors,
    };
  }

  /**
   * Insère ou met à jour une transaction depuis Plaid
   */
  private async upsertTransaction(
    userId: string,
    connectionId: string,
    plaidTx: PlaidTransaction
  ): Promise<void> {
    const category = mapPlaidCategory(plaidTx.category ?? null);
    const isCredit = plaidTx.amount < 0; // Plaid: négatif = crédit (revenu)
    const amount = isCredit ? Math.abs(plaidTx.amount) : -Math.abs(plaidTx.amount);

    await prisma.transaction.upsert({
      where: {
        plaidTransactionId: plaidTx.transaction_id,
      },
      update: {
        date: new Date(plaidTx.date),
        label: plaidTx.name,
        amount,
        type: isCredit ? 'credit' : 'debit',
        category,
        merchantName: plaidTx.merchant_name,
        pendingStatus: plaidTx.pending,
        originalCurrency: plaidTx.iso_currency_code || 'USD',
        updatedAt: new Date(),
      },
      create: {
        userId,
        bankConnectionId: connectionId,
        plaidTransactionId: plaidTx.transaction_id,
        date: new Date(plaidTx.date),
        label: plaidTx.name,
        amount,
        type: isCredit ? 'credit' : 'debit',
        category,
        merchantName: plaidTx.merchant_name,
        pendingStatus: plaidTx.pending,
        originalCurrency: plaidTx.iso_currency_code || 'USD',
        isManual: false,
        isRecurring: false,
      },
    });
  }

  /**
   * Supprime une transaction retirée par Plaid
   */
  private async removeTransaction(removed: RemovedTransaction): Promise<void> {
    await prisma.transaction.deleteMany({
      where: {
        plaidTransactionId: removed.transaction_id,
      },
    });
  }

  /**
   * Déconnecte une banque (supprime l'item Plaid et la connexion locale)
   */
  async disconnectBank(connectionId: string, userId: string): Promise<void> {
    const connection = await prisma.bankConnection.findFirst({
      where: { id: connectionId, userId },
    });

    if (!connection) {
      throw new Error('Connexion bancaire non trouvée');
    }

    // Déchiffre l'access token et supprime l'item chez Plaid
    if (this.isConfigured()) {
      try {
        const accessToken = decrypt(connection.accessToken);
        await plaidClient.itemRemove({
          access_token: accessToken,
        });
      } catch (error) {
        console.warn('Erreur lors de la suppression de l\'item Plaid:', error);
        // Continue quand même pour supprimer la connexion locale
      }
    }

    // Supprime la connexion (les transactions restent mais avec bankConnectionId = null)
    await prisma.bankConnection.delete({
      where: { id: connectionId },
    });
  }

  /**
   * Récupère les soldes actuels des comptes d'une connexion
   */
  async getAccountBalances(connectionId: string): Promise<any[]> {
    if (!this.isConfigured()) {
      throw new Error('Plaid n\'est pas configuré.');
    }

    const connection = await prisma.bankConnection.findUnique({
      where: { id: connectionId },
    });

    if (!connection) {
      throw new Error('Connexion bancaire non trouvée');
    }

    const accessToken = decrypt(connection.accessToken);

    const response = await plaidClient.accountsGet({
      access_token: accessToken,
    });

    const accounts = response.data.accounts.map((account) => ({
      accountId: account.account_id,
      name: account.name,
      mask: account.mask,
      type: account.type,
      subtype: account.subtype,
      balance: {
        current: account.balances.current,
        available: account.balances.available,
        currency: account.balances.iso_currency_code || 'USD',
      },
    }));

    // Met à jour les comptes dans la connexion
    await prisma.bankConnection.update({
      where: { id: connectionId },
      data: { accounts: accounts as any },
    });

    return accounts;
  }

  /**
   * Gère les webhooks Plaid (à implémenter pour la production)
   */
  async handleWebhook(webhookType: string, webhookCode: string, itemId: string): Promise<void> {
    console.log(`Webhook reçu: ${webhookType} - ${webhookCode} pour item ${itemId}`);

    const connection = await prisma.bankConnection.findUnique({
      where: { itemId },
    });

    if (!connection) {
      console.warn(`Connexion non trouvée pour item ${itemId}`);
      return;
    }

    switch (webhookType) {
      case 'TRANSACTIONS':
        if (webhookCode === 'SYNC_UPDATES_AVAILABLE') {
          // De nouvelles transactions sont disponibles
          await this.syncTransactions(connection.id);
        }
        break;

      case 'ITEM':
        if (webhookCode === 'ERROR') {
          // Une erreur s'est produite avec l'item
          await prisma.bankConnection.update({
            where: { id: connection.id },
            data: { status: 'error' },
          });
        } else if (webhookCode === 'PENDING_EXPIRATION') {
          // L'accès va bientôt expirer
          await prisma.bankConnection.update({
            where: { id: connection.id },
            data: { status: 'pending_expiration' },
          });
        }
        break;

      default:
        console.log(`Webhook non géré: ${webhookType}`);
    }
  }
}

export const plaidService = new PlaidService();
