import { Router, Request, Response } from 'express';
import { PrismaClient, Prisma } from '@prisma/client';
import { transactionService } from '../services/transactionService';
import { summaryService } from '../services/summaryService';
import { Period } from '../models/types';

const router = Router();
const prisma = new PrismaClient();

// ==========================================
// FAKE DATA FOR DEMO - Février 2026
// ==========================================
const USE_FAKE_DATA = true; // Mettre à false pour utiliser les vraies données

const FAKE_TRANSACTIONS_FEBRUARY = [
  // REVENUS
  { id: 'tx-001', label: 'Virement Salaire - Entreprise XYZ', amount: 3200, category: 'salaire', date: '2026-02-01', type: 'credit' },
  { id: 'tx-002', label: 'Prime exceptionnelle', amount: 250, category: 'salaire', date: '2026-02-15', type: 'credit' },

  // LOYER & CHARGES
  { id: 'tx-003', label: 'Loyer Février - Appartement', amount: -950, category: 'loyer', date: '2026-02-03', type: 'debit' },
  { id: 'tx-004', label: 'Charges copropriété', amount: -85, category: 'loyer', date: '2026-02-03', type: 'debit' },

  // COURSES ALIMENTAIRES
  { id: 'tx-005', label: 'Carrefour Market', amount: -67.45, category: 'courses', date: '2026-02-02', type: 'debit' },
  { id: 'tx-006', label: 'Lidl', amount: -42.30, category: 'courses', date: '2026-02-05', type: 'debit' },
  { id: 'tx-007', label: 'Monoprix', amount: -38.90, category: 'courses', date: '2026-02-08', type: 'debit' },
  { id: 'tx-008', label: 'Carrefour Market', amount: -55.20, category: 'courses', date: '2026-02-10', type: 'debit' },
  { id: 'tx-009', label: 'Picard Surgelés', amount: -29.80, category: 'courses', date: '2026-02-12', type: 'debit' },
  { id: 'tx-010', label: 'Auchan', amount: -89.50, category: 'courses', date: '2026-02-15', type: 'debit' },
  { id: 'tx-011', label: 'Bio C Bon', amount: -34.60, category: 'courses', date: '2026-02-18', type: 'debit' },
  { id: 'tx-012', label: 'Carrefour Market', amount: -62.15, category: 'courses', date: '2026-02-22', type: 'debit' },
  { id: 'tx-013', label: 'Lidl', amount: -47.80, category: 'courses', date: '2026-02-25', type: 'debit' },
  { id: 'tx-014', label: 'Franprix', amount: -23.40, category: 'courses', date: '2026-02-28', type: 'debit' },

  // RESTAURANTS & SORTIES
  { id: 'tx-015', label: 'Restaurant Le Petit Bistrot', amount: -42.50, category: 'restaurants', date: '2026-02-03', type: 'debit' },
  { id: 'tx-016', label: 'McDonald\'s', amount: -12.90, category: 'restaurants', date: '2026-02-07', type: 'debit' },
  { id: 'tx-017', label: 'Uber Eats - Sushi Shop', amount: -28.50, category: 'restaurants', date: '2026-02-10', type: 'debit' },
  { id: 'tx-018', label: 'Starbucks', amount: -8.40, category: 'restaurants', date: '2026-02-13', type: 'debit' },
  { id: 'tx-019', label: 'Restaurant Italien - Da Marco', amount: -56.00, category: 'restaurants', date: '2026-02-14', type: 'debit' },
  { id: 'tx-020', label: 'Deliveroo - Thai Express', amount: -24.90, category: 'restaurants', date: '2026-02-17', type: 'debit' },
  { id: 'tx-021', label: 'Café des Arts', amount: -15.60, category: 'restaurants', date: '2026-02-20', type: 'debit' },
  { id: 'tx-022', label: 'Pizza Hut', amount: -32.00, category: 'restaurants', date: '2026-02-24', type: 'debit' },

  // TRANSPORT
  { id: 'tx-023', label: 'Navigo Mensuel Février', amount: -86.40, category: 'transport', date: '2026-02-01', type: 'debit' },
  { id: 'tx-024', label: 'Uber - Trajet aéroport', amount: -45.00, category: 'transport', date: '2026-02-09', type: 'debit' },
  { id: 'tx-025', label: 'Station Total - Essence', amount: -65.30, category: 'transport', date: '2026-02-16', type: 'debit' },
  { id: 'tx-026', label: 'Parking Indigo', amount: -12.00, category: 'transport', date: '2026-02-20', type: 'debit' },
  { id: 'tx-027', label: 'Bolt', amount: -18.50, category: 'transport', date: '2026-02-26', type: 'debit' },

  // FACTURES & SERVICES
  { id: 'tx-028', label: 'EDF - Électricité Février', amount: -78.50, category: 'factures', date: '2026-02-05', type: 'debit' },
  { id: 'tx-029', label: 'Free Mobile', amount: -19.99, category: 'factures', date: '2026-02-06', type: 'debit' },
  { id: 'tx-030', label: 'Orange Internet Fibre', amount: -39.99, category: 'factures', date: '2026-02-08', type: 'debit' },
  { id: 'tx-031', label: 'Assurance Habitation - AXA', amount: -32.00, category: 'factures', date: '2026-02-10', type: 'debit' },
  { id: 'tx-032', label: 'Veolia - Eau', amount: -45.80, category: 'factures', date: '2026-02-15', type: 'debit' },

  // ABONNEMENTS
  { id: 'tx-033', label: 'Netflix', amount: -17.99, category: 'abonnements', date: '2026-02-01', type: 'debit' },
  { id: 'tx-034', label: 'Spotify Premium', amount: -10.99, category: 'abonnements', date: '2026-02-01', type: 'debit' },
  { id: 'tx-035', label: 'Amazon Prime', amount: -6.99, category: 'abonnements', date: '2026-02-03', type: 'debit' },
  { id: 'tx-036', label: 'Salle de sport - Basic Fit', amount: -29.99, category: 'abonnements', date: '2026-02-05', type: 'debit' },
  { id: 'tx-037', label: 'iCloud Storage 200Go', amount: -2.99, category: 'abonnements', date: '2026-02-12', type: 'debit' },
  { id: 'tx-038', label: 'Disney+', amount: -8.99, category: 'abonnements', date: '2026-02-15', type: 'debit' },

  // SHOPPING
  { id: 'tx-039', label: 'Zara - Vêtements', amount: -89.90, category: 'shopping', date: '2026-02-04', type: 'debit' },
  { id: 'tx-040', label: 'Amazon - Accessoires tech', amount: -34.99, category: 'shopping', date: '2026-02-11', type: 'debit' },
  { id: 'tx-041', label: 'FNAC - Livre', amount: -22.50, category: 'shopping', date: '2026-02-14', type: 'debit' },
  { id: 'tx-042', label: 'Decathlon - Sport', amount: -45.00, category: 'shopping', date: '2026-02-19', type: 'debit' },
  { id: 'tx-043', label: 'H&M', amount: -59.90, category: 'shopping', date: '2026-02-23', type: 'debit' },

  // SANTÉ
  { id: 'tx-044', label: 'Pharmacie du Centre', amount: -18.50, category: 'sante', date: '2026-02-06', type: 'debit' },
  { id: 'tx-045', label: 'Consultation Dr. Martin', amount: -25.00, category: 'sante', date: '2026-02-13', type: 'debit' },
  { id: 'tx-046', label: 'Opticien Krys - Lentilles', amount: -45.00, category: 'sante', date: '2026-02-21', type: 'debit' },

  // LOISIRS
  { id: 'tx-047', label: 'Cinéma UGC - 2 places', amount: -24.00, category: 'loisirs', date: '2026-02-03', type: 'debit' },
  { id: 'tx-048', label: 'Bowling', amount: -32.00, category: 'loisirs', date: '2026-02-10', type: 'debit' },
  { id: 'tx-049', label: 'Concert - Accor Arena', amount: -75.00, category: 'loisirs', date: '2026-02-17', type: 'debit' },
  { id: 'tx-050', label: 'Escape Game', amount: -28.00, category: 'loisirs', date: '2026-02-24', type: 'debit' },

  // AUTRES
  { id: 'tx-051', label: 'Cadeau anniversaire ami', amount: -50.00, category: 'autres', date: '2026-02-08', type: 'debit' },
  { id: 'tx-052', label: 'Pressing', amount: -15.00, category: 'autres', date: '2026-02-12', type: 'debit' },
  { id: 'tx-053', label: 'Fleuriste - Bouquet', amount: -35.00, category: 'autres', date: '2026-02-14', type: 'debit' },
  { id: 'tx-054', label: 'Coiffeur', amount: -28.00, category: 'autres', date: '2026-02-20', type: 'debit' },
  { id: 'tx-055', label: 'Retrait DAB', amount: -60.00, category: 'autres', date: '2026-02-27', type: 'debit' },
];

// Helper pour enrichir les fake transactions avec icônes et couleurs
function enrichFakeTransactions(transactions: typeof FAKE_TRANSACTIONS_FEBRUARY) {
  return transactions.map(tx => {
    const cat = tx.category?.toLowerCase() || 'autres';
    const config = CATEGORY_CONFIG[cat] || CATEGORY_CONFIG.autres;
    return {
      ...tx,
      userId: 'user-test-001',
      createdAt: new Date(tx.date),
      updatedAt: new Date(tx.date),
      date: new Date(tx.date),
      categoryIcon: config.icon,
      categoryColor: config.color,
    };
  });
}

// Icones et couleurs par catégorie
const CATEGORY_CONFIG: Record<string, { icon: string; color: string }> = {
  loyer: { icon: '🏠', color: '#6366F1' },
  courses: { icon: '🛒', color: '#10B981' },
  restaurants: { icon: '🍽️', color: '#F59E0B' },
  transport: { icon: '🚗', color: '#3B82F6' },
  factures: { icon: '📄', color: '#8B5CF6' },
  loisirs: { icon: '🎮', color: '#EC4899' },
  sante: { icon: '🏥', color: '#EF4444' },
  abonnements: { icon: '📱', color: '#6366F1' },
  shopping: { icon: '🛍️', color: '#F97316' },
  salaire: { icon: '💰', color: '#22C55E' },
  autres: { icon: '📦', color: '#6B7280' },
};

/**
 * POST /transactions/import
 * Importe une liste de transactions pour un utilisateur
 *
 * Body: { userId, transactions: [...] }
 */
router.post('/import', async (req: Request, res: Response) => {
  try {
    const { userId, transactions } = req.body;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    if (!Array.isArray(transactions) || transactions.length === 0) {
      return res.status(400).json({
        error: 'transactions doit être un tableau non vide',
      });
    }

    const result = await transactionService.importTransactions(userId, transactions);
    return res.status(201).json({
      message: `${result.imported} transactions importées sur ${result.total}`,
      ...result,
    });
  } catch (error) {
    console.error('Erreur POST /transactions/import:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * GET /transactions
 * Liste les transactions avec filtres avancés et pagination
 *
 * Query params:
 * - userId (obligatoire)
 * - page (défaut: 1)
 * - limit (défaut: 20, max: 100)
 * - category (optionnel)
 * - type (optionnel: "debit" ou "credit")
 * - startDate (optionnel, YYYY-MM-DD)
 * - endDate (optionnel, YYYY-MM-DD)
 * - minAmount (optionnel)
 * - maxAmount (optionnel)
 * - search (optionnel, recherche dans le libellé)
 * - sortBy (défaut: date, options: date, amount, category)
 * - sortOrder (défaut: desc)
 * - period (optionnel: this_month, last_month, etc. - si pas de dates)
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      userId,
      page = '1',
      limit = '20',
      category,
      type,
      startDate,
      endDate,
      minAmount,
      maxAmount,
      search,
      sortBy = 'date',
      sortOrder = 'desc',
      period,
    } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    // FAKE DATA MODE
    if (USE_FAKE_DATA) {
      let fakeData = enrichFakeTransactions(FAKE_TRANSACTIONS_FEBRUARY);

      // Filtre par catégorie
      if (category && typeof category === 'string') {
        fakeData = fakeData.filter(tx => tx.category.toLowerCase() === category.toLowerCase());
      }

      // Filtre par type
      if (type === 'debit') {
        fakeData = fakeData.filter(tx => tx.amount < 0);
      } else if (type === 'credit') {
        fakeData = fakeData.filter(tx => tx.amount > 0);
      }

      // Filtre par recherche
      if (search && typeof search === 'string' && search.trim()) {
        const searchLower = search.toLowerCase();
        fakeData = fakeData.filter(tx => tx.label.toLowerCase().includes(searchLower));
      }

      // Tri
      if (sortBy === 'amount') {
        fakeData.sort((a, b) => sortOrder === 'asc' ? a.amount - b.amount : b.amount - a.amount);
      } else if (sortBy === 'category') {
        fakeData.sort((a, b) => sortOrder === 'asc'
          ? a.category.localeCompare(b.category)
          : b.category.localeCompare(a.category));
      } else {
        // Par défaut tri par date
        fakeData.sort((a, b) => sortOrder === 'asc'
          ? new Date(a.date).getTime() - new Date(b.date).getTime()
          : new Date(b.date).getTime() - new Date(a.date).getTime());
      }

      // Pagination
      const pageNum = Math.max(1, parseInt(page as string) || 1);
      const limitNum = Math.min(100, Math.max(1, parseInt(limit as string) || 20));
      const skip = (pageNum - 1) * limitNum;
      const totalCount = fakeData.length;
      const paginatedData = fakeData.slice(skip, skip + limitNum);

      // Stats
      const totalShown = fakeData.reduce((sum, t) => sum + t.amount, 0);
      const averageAmount = fakeData.length > 0 ? totalShown / fakeData.length : 0;

      return res.json({
        transactions: paginatedData,
        pagination: {
          currentPage: pageNum,
          totalPages: Math.ceil(totalCount / limitNum),
          totalTransactions: totalCount,
          limit: limitNum,
        },
        stats: {
          totalShown: Math.round(totalShown * 100) / 100,
          averageAmount: Math.round(averageAmount * 100) / 100,
          transactionCount: totalCount,
        },
      });
    }

    // Pagination
    const pageNum = Math.max(1, parseInt(page as string) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string) || 20));
    const skip = (pageNum - 1) * limitNum;

    // Construction du where
    const where: Prisma.TransactionWhereInput = { userId };

    // Filtres de date
    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate as string);
      }
      if (endDate) {
        const end = new Date(endDate as string);
        end.setHours(23, 59, 59, 999);
        where.date.lte = end;
      }
    } else if (period) {
      // Utiliser la période si pas de dates spécifiques
      const { start, end } = summaryService.getPeriodDates(period as Period);
      where.date = { gte: start, lte: end };
    }

    // Filtre catégorie
    if (category && typeof category === 'string') {
      where.category = category.toLowerCase();
    }

    // Filtre type (debit/credit)
    if (type === 'debit') {
      where.OR = [{ type: 'debit' }, { amount: { lt: 0 } }];
    } else if (type === 'credit') {
      where.OR = [{ type: 'credit' }, { amount: { gt: 0 } }];
    }

    // Filtre montant
    if (minAmount || maxAmount) {
      // Pour les montants, on filtre sur la valeur absolue
      const amountFilter: Prisma.FloatFilter = {};
      if (minAmount) {
        // Comme les dépenses sont négatives, on doit inverser la logique
        amountFilter.lte = -parseFloat(minAmount as string);
      }
      if (maxAmount) {
        amountFilter.gte = -parseFloat(maxAmount as string);
      }
      // On applique sur les dépenses (montants négatifs)
      if (type !== 'credit') {
        where.amount = amountFilter;
      }
    }

    // Recherche dans le libellé
    if (search && typeof search === 'string' && search.trim()) {
      where.label = { contains: search.trim(), mode: 'insensitive' };
    }

    // Tri
    const orderBy: Prisma.TransactionOrderByWithRelationInput = {};
    const validSortFields = ['date', 'amount', 'category', 'label'];
    const sortField = validSortFields.includes(sortBy as string) ? sortBy : 'date';
    orderBy[sortField as keyof Prisma.TransactionOrderByWithRelationInput] =
      sortOrder === 'asc' ? 'asc' : 'desc';

    // Requêtes en parallèle
    const [transactions, totalCount] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy,
        skip,
        take: limitNum,
      }),
      prisma.transaction.count({ where }),
    ]);

    // Calcul des stats pour les transactions filtrées
    const allFiltered = await prisma.transaction.findMany({
      where,
      select: { amount: true },
    });

    const totalShown = allFiltered.reduce((sum, t) => sum + t.amount, 0);
    const averageAmount = allFiltered.length > 0 ? totalShown / allFiltered.length : 0;

    // Enrichir les transactions avec icône et couleur
    const enrichedTransactions = transactions.map((tx) => {
      const cat = tx.category?.toLowerCase() || 'autres';
      const config = CATEGORY_CONFIG[cat] || CATEGORY_CONFIG.autres;
      return {
        ...tx,
        categoryIcon: config.icon,
        categoryColor: config.color,
      };
    });

    return res.json({
      transactions: enrichedTransactions,
      pagination: {
        currentPage: pageNum,
        totalPages: Math.ceil(totalCount / limitNum),
        totalTransactions: totalCount,
        limit: limitNum,
      },
      stats: {
        totalShown: Math.round(totalShown * 100) / 100,
        averageAmount: Math.round(averageAmount * 100) / 100,
        transactionCount: totalCount,
      },
    });
  } catch (error) {
    console.error('Erreur GET /transactions:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * GET /transactions/recurring
 * Liste les transactions récurrentes d'un utilisateur
 */
router.get('/recurring', async (req: Request, res: Response) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    // FAKE DATA MODE
    if (USE_FAKE_DATA) {
      const fakeRecurring = [
        { id: 'rec-001', label: 'Netflix', amount: -17.99, category: 'abonnements', frequency: 'monthly', nextDate: '2026-03-01', categoryIcon: '📱', categoryColor: '#6366F1' },
        { id: 'rec-002', label: 'Spotify Premium', amount: -10.99, category: 'abonnements', frequency: 'monthly', nextDate: '2026-03-01', categoryIcon: '📱', categoryColor: '#6366F1' },
        { id: 'rec-003', label: 'Amazon Prime', amount: -6.99, category: 'abonnements', frequency: 'monthly', nextDate: '2026-03-03', categoryIcon: '📱', categoryColor: '#6366F1' },
        { id: 'rec-004', label: 'Basic Fit', amount: -29.99, category: 'abonnements', frequency: 'monthly', nextDate: '2026-03-05', categoryIcon: '📱', categoryColor: '#6366F1' },
        { id: 'rec-005', label: 'Disney+', amount: -8.99, category: 'abonnements', frequency: 'monthly', nextDate: '2026-03-15', categoryIcon: '📱', categoryColor: '#6366F1' },
        { id: 'rec-006', label: 'Free Mobile', amount: -19.99, category: 'factures', frequency: 'monthly', nextDate: '2026-03-06', categoryIcon: '📄', categoryColor: '#8B5CF6' },
        { id: 'rec-007', label: 'Orange Internet Fibre', amount: -39.99, category: 'factures', frequency: 'monthly', nextDate: '2026-03-08', categoryIcon: '📄', categoryColor: '#8B5CF6' },
        { id: 'rec-008', label: 'Loyer Appartement', amount: -950.00, category: 'loyer', frequency: 'monthly', nextDate: '2026-03-03', categoryIcon: '🏠', categoryColor: '#6366F1' },
        { id: 'rec-009', label: 'Assurance Habitation AXA', amount: -32.00, category: 'factures', frequency: 'monthly', nextDate: '2026-03-10', categoryIcon: '📄', categoryColor: '#8B5CF6' },
        { id: 'rec-010', label: 'Navigo Mensuel', amount: -86.40, category: 'transport', frequency: 'monthly', nextDate: '2026-03-01', categoryIcon: '🚗', categoryColor: '#3B82F6' },
        { id: 'rec-011', label: 'Salaire - Entreprise XYZ', amount: 3200.00, category: 'salaire', frequency: 'monthly', nextDate: '2026-03-01', categoryIcon: '💰', categoryColor: '#22C55E' },
      ];

      return res.json({
        count: fakeRecurring.length,
        transactions: fakeRecurring,
      });
    }

    const transactions = await transactionService.getRecurringTransactions(userId);
    return res.json({
      count: transactions.length,
      transactions,
    });
  } catch (error) {
    console.error('Erreur GET /transactions/recurring:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * PATCH /transactions/:id
 * Modifie une transaction (catégorie et/ou libellé)
 */
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { category, label } = req.body;

    const updateData: Prisma.TransactionUpdateInput = {};

    if (category && typeof category === 'string') {
      updateData.category = category.toLowerCase().trim();
    }

    if (label && typeof label === 'string') {
      updateData.label = label.trim();
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ error: 'Aucune donnée à mettre à jour' });
    }

    const transaction = await prisma.transaction.update({
      where: { id },
      data: updateData,
    });

    const cat = transaction.category?.toLowerCase() || 'autres';
    const config = CATEGORY_CONFIG[cat] || CATEGORY_CONFIG.autres;

    return res.json({
      success: true,
      transaction: {
        ...transaction,
        categoryIcon: config.icon,
        categoryColor: config.color,
      },
    });
  } catch (error: any) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Transaction non trouvée' });
    }
    console.error('Erreur PATCH /transactions/:id:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * PATCH /transactions/:id/category
 * Change la catégorie d'une transaction spécifique (legacy, gardé pour compatibilité)
 */
router.patch('/:id/category', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { category } = req.body;

    if (!category || typeof category !== 'string') {
      return res.status(400).json({ error: 'category est requis' });
    }

    const normalizedCategory = category.toLowerCase().trim();
    const transaction = await transactionService.updateTransactionCategory(id, normalizedCategory);

    if (!transaction) {
      return res.status(404).json({ error: 'Transaction non trouvée' });
    }

    return res.json({
      success: true,
      transaction,
    });
  } catch (error) {
    console.error('Erreur PATCH /transactions/:id/category:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * DELETE /transactions/:id
 * Supprime une transaction spécifique
 */
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const transaction = await prisma.transaction.delete({
      where: { id },
    });

    return res.json({
      success: true,
      message: 'Transaction supprimée',
      deletedTransaction: {
        id: transaction.id,
        label: transaction.label,
        amount: transaction.amount,
      },
    });
  } catch (error: any) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Transaction non trouvée' });
    }
    console.error('Erreur DELETE /transactions/:id:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * DELETE /transactions
 * Supprime toutes les transactions d'un utilisateur (pour tests/reset)
 */
router.delete('/', async (req: Request, res: Response) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    const result = await transactionService.deleteAllTransactions(userId);
    return res.json({
      message: `${result.deleted} transactions supprimées`,
      ...result,
    });
  } catch (error) {
    console.error('Erreur DELETE /transactions:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

export default router;
