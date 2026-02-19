# Budget Agent Backend

Backend TypeScript pour l'agent Budget & Cashflow - une API REST pour la gestion des finances personnelles.

## Stack technique

- **Langage**: TypeScript
- **Runtime**: Node.js
- **Framework**: Express.js
- **Base de données**: PostgreSQL
- **ORM**: Prisma

## Installation

```bash
# 1. Installer les dépendances
npm install

# 2. Copier et configurer les variables d'environnement
cp .env.example .env
# Éditer .env avec vos paramètres PostgreSQL

# 3. Générer le client Prisma
npm run db:generate

# 4. Créer les tables (première fois)
npm run db:migrate
# ou pour dev rapide sans migration versionnée:
npm run db:push

# 5. (Optionnel) Peupler avec des données de test
npm run db:seed
```

## Lancement

```bash
# Mode développement (hot reload)
npm run dev

# Mode production
npm run build
npm start
```

Le serveur démarre sur `http://localhost:3000` par défaut.

## Variables d'environnement

```env
DATABASE_URL="postgresql://user:password@localhost:5432/budget_agent_db?schema=public"
PORT=3000
NODE_ENV=development
```

## Endpoints API

### Santé
```bash
GET /api/health
```

### Résumé financier

```bash
# Résumé global du mois
GET /api/summary?userId=user-test-001&period=this_month

# Résumé par catégorie
GET /api/summary/category?userId=user-test-001&category=restaurants&period=this_month

# Liste des catégories
GET /api/summary/categories?userId=user-test-001
```

### Prévisions (Forecast)

```bash
# Projection de cashflow fin de mois
GET /api/forecast/cashflow?userId=user-test-001&period=this_month

# Projection enrichie (avec récurrents)
GET /api/forecast/enhanced?userId=user-test-001&period=this_month
```

### Budgets

```bash
# Créer/modifier un budget
POST /api/budget
Content-Type: application/json
{
  "userId": "user-test-001",
  "category": "restaurants",
  "amountMonthly": 150
}

# Lister les budgets
GET /api/budget?userId=user-test-001

# Statut d'un budget
GET /api/budget/status?userId=user-test-001&category=restaurants&period=this_month

# Statut de tous les budgets
GET /api/budget/status/all?userId=user-test-001&period=this_month

# Supprimer un budget
DELETE /api/budget/restaurants?userId=user-test-001
```

### Transactions

```bash
# Lister les transactions
GET /api/transactions?userId=user-test-001&period=this_month

# Importer des transactions
POST /api/transactions/import
Content-Type: application/json
{
  "userId": "user-test-001",
  "transactions": [
    {
      "date": "2025-01-15",
      "label": "Restaurant",
      "amount": -25.50,
      "type": "debit",
      "category": "restaurants",
      "isRecurring": false
    }
  ]
}

# Transactions récurrentes
GET /api/transactions/recurring?userId=user-test-001
```

## Exemples curl

```bash
# Résumé financier
curl "http://localhost:3000/api/summary?userId=user-test-001&period=this_month"

# Statut budget restaurants
curl "http://localhost:3000/api/budget/status?userId=user-test-001&category=restaurants"

# Créer un budget
curl -X POST http://localhost:3000/api/budget \
  -H "Content-Type: application/json" \
  -d '{"userId":"user-test-001","category":"loisirs","amountMonthly":100}'

# Projection cashflow
curl "http://localhost:3000/api/forecast/cashflow?userId=user-test-001"
```

## Périodes disponibles

- `this_month` - Mois en cours (défaut)
- `last_month` - Mois précédent
- `last_3_months` - 3 derniers mois
- `this_year` - Année en cours

## Structure du projet

```
src/
├── index.ts           # Point d'entrée Express
├── db/
│   └── client.ts      # Client Prisma singleton
├── models/
│   └── types.ts       # Types TypeScript partagés
├── services/
│   ├── transactionService.ts   # Gestion transactions
│   ├── summaryService.ts       # Calculs résumé
│   ├── budgetService.ts        # Gestion budgets
│   └── forecastService.ts      # Projections
├── routes/
│   ├── index.ts               # Router principal
│   ├── summaryRoutes.ts
│   ├── budgetRoutes.ts
│   ├── forecastRoutes.ts
│   └── transactionRoutes.ts
└── seed/
    └── mockData.ts    # Données de test
```

## Utilisation comme tools pour agent LLM

Ces endpoints peuvent être exposés comme "tools" à un agent LLM Budget:

| Tool | Endpoint | Description |
|------|----------|-------------|
| `get_financial_summary` | GET /api/summary | Vue globale des finances |
| `get_category_spending` | GET /api/summary/category | Dépenses par catégorie |
| `get_cashflow_forecast` | GET /api/forecast/cashflow | Projection fin de mois |
| `get_budget_status` | GET /api/budget/status | Suivi d'un budget |
| `set_budget` | POST /api/budget | Définir un budget |

## Développement

```bash
# Prisma Studio (interface visuelle BDD)
npm run db:studio

# Reset et re-seed
npm run db:push && npm run db:seed
```
