import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import routes from './routes';
import prisma from './db/client';

// Charge les variables d'environnement
dotenv.config();

// ==========================================
// FAKE DATA MODE FOR DEMO
// ==========================================
const USE_FAKE_DATA = true;

const app: Express = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());

// Logging des requêtes (simple)
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} - ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// Routes API
app.use('/api', routes);

// Route racine
app.get('/', (req: Request, res: Response) => {
  res.json({
    name: 'Budget Agent Backend',
    version: '1.0.0',
    description: 'API pour l\'agent Budget & Cashflow',
    endpoints: {
      health: 'GET /api/health',
      summary: 'GET /api/summary?userId=...&period=this_month',
      categorySummary: 'GET /api/summary/category?userId=...&category=...&period=this_month',
      categories: 'GET /api/summary/categories?userId=...',
      forecast: 'GET /api/forecast/cashflow?userId=...&period=this_month',
      budget: {
        list: 'GET /api/budget?userId=...',
        create: 'POST /api/budget { userId, category, amountMonthly }',
        status: 'GET /api/budget/status?userId=...&category=...&period=this_month',
        statusAll: 'GET /api/budget/status/all?userId=...&period=this_month',
      },
      transactions: {
        list: 'GET /api/transactions?userId=...&period=this_month',
        import: 'POST /api/transactions/import { userId, transactions: [...] }',
        recurring: 'GET /api/transactions/recurring?userId=...',
      },
    },
  });
});

// Gestion des erreurs 404
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Route non trouvée' });
});

// Gestion globale des erreurs
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Erreur non gérée:', err);
  res.status(500).json({ error: 'Erreur interne du serveur' });
});

// Démarrage du serveur
async function start() {
  try {
    // Skip database connection in fake data mode
    if (USE_FAKE_DATA) {
      console.log('⚠️  Mode FAKE DATA activé - pas de connexion à la base de données');
    } else {
      // Test de connexion à la base de données
      await prisma.$connect();
      console.log('✅ Connecté à PostgreSQL');
    }

    app.listen(PORT, () => {
      console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`);
      console.log(`📚 Documentation: http://localhost:${PORT}/`);
    });
  } catch (error) {
    console.error('❌ Erreur au démarrage:', error);
    process.exit(1);
  }
}

// Gestion de l'arrêt propre
process.on('SIGINT', async () => {
  console.log('\n👋 Arrêt du serveur...');
  if (!USE_FAKE_DATA) {
    await prisma.$disconnect();
  }
  process.exit(0);
});

process.on('SIGTERM', async () => {
  if (!USE_FAKE_DATA) {
    await prisma.$disconnect();
  }
  process.exit(0);
});

start();
