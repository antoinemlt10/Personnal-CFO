// Types partagés pour l'application Budget Agent

export type TransactionType = 'debit' | 'credit';

export type Period = 'this_month' | 'last_month' | 'last_3_months' | 'this_year';

// Résumé global des finances
export interface FinancialSummary {
  period: {
    start: Date;
    end: Date;
    label: string;
  };
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  transactionCount: number;
  categoryBreakdown: CategoryBreakdown[];
  currency?: string; // Devise utilisée pour les montants
}

// Détail par catégorie
export interface CategoryBreakdown {
  category: string;
  total: number;
  transactionCount: number;
  percentage: number; // % du total des dépenses
}

// Résumé pour une catégorie spécifique
export interface CategorySummary {
  category: string;
  period: {
    start: Date;
    end: Date;
  };
  totalSpent: number;
  transactionCount: number;
  transactions: {
    id: string;
    date: Date;
    label: string;
    amount: number;
  }[];
  currency?: string; // Devise utilisée pour les montants
}

// Prévision de cashflow
export interface CashflowForecast {
  period: {
    start: Date;
    end: Date;
  };
  daysElapsed: number;
  daysRemaining: number;
  currentBalance: number;
  averageDailyExpense: number;
  averageDailyIncome: number;
  projectedEndOfMonthBalance: number;
  projectedTotalExpenses: number;
  projectedTotalIncome: number;
  warning?: string;
}

// Statut du budget
export interface BudgetStatus {
  category: string;
  budgetAmount: number;
  spentAmount: number;
  remainingAmount: number;
  percentageUsed: number;
  daysElapsed: number;
  daysRemaining: number;
  projectedEndOfMonthSpending: number;
  isOverBudget: boolean;
  willExceedBudget: boolean;
  recommendation?: string;
}

// DTO pour création/mise à jour de budget
export interface CreateBudgetDto {
  userId: string;
  category: string;
  amountMonthly: number;
}

// DTO pour import de transactions
export interface ImportTransactionDto {
  date: string; // ISO date string
  label: string;
  amount: number;
  type: TransactionType;
  category: string;
  isRecurring?: boolean;
}
