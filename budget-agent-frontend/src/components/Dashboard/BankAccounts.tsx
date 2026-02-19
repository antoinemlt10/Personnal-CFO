import React from 'react';
import { useSettings } from '@/context/SettingsContext';

export interface BankAccount {
  id: string;
  name: string;
  bank: string;
  type: 'checking' | 'savings' | 'credit';
  balance: number;
  currency: string;
}

interface BankAccountsProps {
  accounts: BankAccount[];
  onAddAccount?: () => void;
}

const ACCOUNT_TYPE_LABEL: Record<BankAccount['type'], string> = {
  checking: 'Compte courant',
  savings: 'Épargne',
  credit: 'Crédit',
};

export const BankAccounts: React.FC<BankAccountsProps> = ({
  accounts,
  onAddAccount,
}) => {
  const { formatAmount } = useSettings();

  const totalBalance = accounts.reduce(
    (sum, acc) => sum + acc.balance,
    0
  );

  return (
    <section className="rounded-2xl border border-border bg-card shadow-sm p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <span>🏦 Comptes bancaires</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Comptes connectés via Plaid (mode démo)
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Total</p>
          <p className="text-sm font-semibold text-foreground">
            {formatAmount(totalBalance, false)}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {accounts.map((account) => (
          <div
            key={account.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 dark:bg-background/80 px-3 py-2.5"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-secondary flex items-center justify-center text-sm">
                {account.bank[0]?.toUpperCase() || '🏦'}
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">
                  {account.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {account.bank} · {ACCOUNT_TYPE_LABEL[account.type]}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold text-foreground">
                {formatAmount(account.balance, false)}
              </p>
              <p className="text-xs text-muted-foreground">
                {account.currency}
              </p>
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={onAddAccount}
          className="mt-1 inline-flex items-center justify-center w-full rounded-xl border border-dashed border-border text-sm text-muted-foreground hover:border-primary/60 hover:text-primary px-3 py-2.5 transition-colors"
        >
          <span className="mr-2 text-base">＋</span>
          <span>Ajouter un compte</span>
        </button>
      </div>
    </section>
  );
};

