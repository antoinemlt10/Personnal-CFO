'use client';

import { useState, useEffect, useCallback } from 'react';
import { usePlaidLink, PlaidLinkOnSuccess, PlaidLinkOptions } from 'react-plaid-link';
import Link from 'next/link';
import { AppLayout } from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { Toast, useToast } from '@/components/Toast';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

interface BankAccount {
  accountId: string;
  name: string;
  officialName?: string;
  mask: string;
  type: string;
  subtype: string;
  balance: {
    current: number;
    available: number;
    currency: string;
  };
}

interface BankConnection {
  id: string;
  institutionId: string;
  institutionName: string;
  institutionLogo: string | null;
  accounts: BankAccount[];
  status: 'active' | 'error' | 'expired' | 'pending_expiration';
  errorCode?: string;
  errorMessage?: string;
  lastSyncAt: string | null;
  transactionsSynced: number;
  createdAt: string;
}

interface PlaidStatus {
  configured: boolean;
  environment: string;
  isSandbox: boolean;
}

export default function BankConnectionPage() {
  const { user } = useAuth();
  const { formatAmount } = useSettings();
  const { toast, showToast, hideToast } = useToast();
  const userId = user?.id || DEMO_USER_ID;

  // States
  const [plaidStatus, setPlaidStatus] = useState<PlaidStatus | null>(null);
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [connections, setConnections] = useState<BankConnection[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState<string | null>(null);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [showDisconnectModal, setShowDisconnectModal] = useState<string | null>(null);

  // Fetch Plaid status
  useEffect(() => {
    async function fetchStatus() {
      try {
        const res = await fetch(`${API_URL}/api/plaid/status`);
        const data = await res.json();
        setPlaidStatus(data);
      } catch (error) {
        console.error('Erreur fetch plaid status:', error);
      }
    }
    fetchStatus();
  }, []);

  // Fetch connections
  const fetchConnections = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`${API_URL}/api/plaid/connections?userId=${userId}`);
      const data = await res.json();
      setConnections(data.connections || []);
    } catch (error) {
      console.error('Erreur fetch connections:', error);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchConnections();
  }, [fetchConnections]);

  // Create link token for Plaid Link
  const createLinkToken = async () => {
    try {
      const res = await fetch(`${API_URL}/api/plaid/create_link_token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Erreur lors de la création du token');
      }

      const data = await res.json();
      setLinkToken(data.linkToken);
    } catch (error: any) {
      showToast(error.message || 'Erreur de connexion', 'error');
    }
  };

  // Handle successful Plaid Link
  const onPlaidSuccess: PlaidLinkOnSuccess = async (publicToken, metadata) => {
    try {
      const res = await fetch(`${API_URL}/api/plaid/exchange_public_token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          publicToken,
          institutionId: metadata.institution?.institution_id,
          institutionName: metadata.institution?.name,
        }),
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || 'Erreur lors de la connexion');
      }

      const data = await res.json();
      showToast(`${metadata.institution?.name} connectée avec succes!`, 'success');
      setLinkToken(null);
      fetchConnections();

      // Sync immediately after connection
      syncConnection(data.connectionId);
    } catch (error: any) {
      showToast(error.message || 'Erreur de connexion bancaire', 'error');
    }
  };

  // Plaid Link config
  const plaidConfig: PlaidLinkOptions = {
    token: linkToken || '',
    onSuccess: onPlaidSuccess,
    onExit: (err) => {
      if (err) {
        console.error('Plaid Link exit error:', err);
      }
      setLinkToken(null);
    },
  };

  const { open, ready } = usePlaidLink(plaidConfig);

  // Open Plaid Link when token is ready
  useEffect(() => {
    if (linkToken && ready) {
      open();
    }
  }, [linkToken, ready, open]);

  // Sync a specific connection
  const syncConnection = async (connectionId: string) => {
    try {
      setIsSyncing(connectionId);
      const res = await fetch(`${API_URL}/api/plaid/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, connectionId }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.requiresReauth) {
          showToast('Reconnexion necessaire. Cliquez sur la banque pour vous reconnecter.', 'warning');
        } else {
          throw new Error(data.message || 'Erreur de synchronisation');
        }
        return;
      }

      showToast(`${data.added} nouvelle(s) transaction(s) importee(s)`, 'success');
      fetchConnections();
    } catch (error: any) {
      showToast(error.message || 'Erreur de synchronisation', 'error');
    } finally {
      setIsSyncing(null);
    }
  };

  // Disconnect a bank
  const disconnectBank = async (connectionId: string) => {
    try {
      setDisconnectingId(connectionId);
      const res = await fetch(
        `${API_URL}/api/plaid/disconnect/${connectionId}?userId=${userId}`,
        { method: 'DELETE' }
      );

      if (!res.ok) {
        throw new Error('Erreur lors de la deconnexion');
      }

      showToast('Banque deconnectee', 'success');
      setShowDisconnectModal(null);
      fetchConnections();
    } catch (error: any) {
      showToast(error.message, 'error');
    } finally {
      setDisconnectingId(null);
    }
  };

  // Format date
  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'Jamais';
    return new Date(dateStr).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Get status badge
  const getStatusBadge = (status: string, errorCode?: string) => {
    switch (status) {
      case 'active':
        return (
          <span className="px-2 py-1 text-xs font-medium bg-green-100 dark:bg-green-950/50 text-green-700 dark:text-green-400 rounded-full">
            Connectee
          </span>
        );
      case 'error':
        return (
          <span className="px-2 py-1 text-xs font-medium bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-400 rounded-full" title={errorCode}>
            Erreur
          </span>
        );
      case 'pending_expiration':
        return (
          <span className="px-2 py-1 text-xs font-medium bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 rounded-full">
            Expiration proche
          </span>
        );
      case 'expired':
        return (
          <span className="px-2 py-1 text-xs font-medium bg-muted text-muted-foreground rounded-full">
            Expiree
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-background">
        {/* Header */}
        <div className="bg-card border-b border-border px-4 sm:px-6 py-4">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center gap-3 mb-2">
              <Link
                href="/settings"
                className="p-2 hover:bg-accent rounded-lg transition-colors"
              >
                <svg className="w-5 h-5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <div>
                <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
                  <span>🏦</span> Connexions bancaires
                </h1>
                <p className="text-sm text-muted-foreground">
                  Connectez vos comptes pour importer automatiquement vos transactions
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6">
          {/* Sandbox badge */}
          {plaidStatus?.isSandbox && (
            <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-xl p-4 flex items-start gap-3">
              <span className="text-2xl">🧪</span>
              <div>
                <p className="font-medium text-amber-800 dark:text-amber-400">Mode Test (Sandbox)</p>
                <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                  Utilisez les identifiants de test Plaid : <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">user_good</code> / <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">pass_good</code>
                </p>
              </div>
            </div>
          )}

          {/* Security notice */}
          <div className="bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-800 rounded-xl p-4 flex items-start gap-3">
            <span className="text-2xl">🔒</span>
            <div>
              <p className="font-medium text-blue-900 dark:text-blue-400">Connexion securisee par Plaid</p>
              <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                Vos donnees bancaires sont chiffrees et securisees. Plaid est utilise par des millions d&apos;utilisateurs
                et des entreprises comme Venmo, Coinbase et American Express.
              </p>
            </div>
          </div>

          {/* Connect new bank button */}
          {plaidStatus?.configured ? (
            <button
              onClick={createLinkToken}
              disabled={!!linkToken}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium py-4 px-6 rounded-xl transition-colors flex items-center justify-center gap-3"
            >
              {linkToken ? (
                <>
                  <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full" />
                  Chargement de Plaid Link...
                </>
              ) : (
                <>
                  <span className="text-xl">🏦</span>
                  Connecter une nouvelle banque
                </>
              )}
            </button>
          ) : (
            <div className="bg-secondary rounded-xl p-6 text-center">
              <span className="text-4xl">⚙️</span>
              <p className="mt-3 font-medium text-foreground">Plaid n&apos;est pas configure</p>
              <p className="text-sm text-muted-foreground mt-1">
                Ajoutez PLAID_CLIENT_ID et PLAID_SECRET dans les variables d&apos;environnement du backend
              </p>
            </div>
          )}

          {/* Connected banks */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground">
              Banques connectees ({connections.length})
            </h2>

            {isLoading ? (
              <div className="space-y-4">
                {[1, 2].map((i) => (
                  <div key={i} className="bg-card rounded-xl p-6 border border-border animate-pulse">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-muted rounded-xl" />
                      <div className="flex-1">
                        <div className="h-5 bg-muted rounded w-32 mb-2" />
                        <div className="h-4 bg-muted rounded w-48" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : connections.length === 0 ? (
              <div className="bg-card rounded-xl p-8 border border-border text-center">
                <span className="text-4xl">🏦</span>
                <p className="mt-3 font-medium text-foreground">Aucune banque connectee</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Connectez votre premiere banque pour commencer a importer vos transactions
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {connections.map((connection) => (
                  <div
                    key={connection.id}
                    className="bg-card rounded-xl p-6 border border-border hover:border-accent transition-colors"
                  >
                    {/* Bank header */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-4">
                        {connection.institutionLogo ? (
                          <img
                            src={connection.institutionLogo}
                            alt={connection.institutionName}
                            className="w-12 h-12 rounded-xl object-contain bg-secondary"
                          />
                        ) : (
                          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center text-white text-xl font-bold">
                            {connection.institutionName.charAt(0)}
                          </div>
                        )}
                        <div>
                          <h3 className="font-semibold text-foreground flex items-center gap-2">
                            {connection.institutionName}
                            {getStatusBadge(connection.status, connection.errorCode)}
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            {connection.accounts?.length || 0} compte(s) • {connection.transactionsSynced} transactions
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Derniere sync: {formatDate(connection.lastSyncAt)}
                          </p>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => syncConnection(connection.id)}
                          disabled={isSyncing === connection.id}
                          className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors disabled:opacity-50"
                          title="Synchroniser"
                        >
                          {isSyncing === connection.id ? (
                            <div className="animate-spin h-5 w-5 border-2 border-blue-600 dark:border-blue-400 border-t-transparent rounded-full" />
                          ) : (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                          )}
                        </button>
                        <button
                          onClick={() => setShowDisconnectModal(connection.id)}
                          className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors"
                          title="Deconnecter"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {/* Error message */}
                    {connection.status === 'error' && connection.errorMessage && (
                      <div className="mt-4 p-3 bg-red-50 dark:bg-red-950/50 rounded-lg">
                        <p className="text-sm text-red-700 dark:text-red-400">{connection.errorMessage}</p>
                      </div>
                    )}

                    {/* Accounts */}
                    {connection.accounts && connection.accounts.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-border">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
                          Comptes
                        </p>
                        <div className="space-y-2">
                          {connection.accounts.map((account) => (
                            <div
                              key={account.accountId}
                              className="flex items-center justify-between py-2 px-3 bg-secondary rounded-lg"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 bg-card rounded-lg flex items-center justify-center text-sm border border-border">
                                  {account.type === 'depository' ? '🏦' : account.type === 'credit' ? '💳' : '📊'}
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-foreground">{account.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    •••• {account.mask} • {account.subtype}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-semibold text-foreground">
                                  {formatAmount(account.balance.current)}
                                </p>
                                {account.balance.available !== account.balance.current && (
                                  <p className="text-xs text-muted-foreground">
                                    Dispo: {formatAmount(account.balance.available)}
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Disconnect confirmation modal */}
        {showDisconnectModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-card rounded-2xl w-full max-w-sm p-6 border border-border">
              <div className="text-center mb-4">
                <div className="w-12 h-12 bg-red-100 dark:bg-red-950/50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-foreground">Deconnecter cette banque ?</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Les transactions deja importees seront conservees.
                  Vous devrez vous reconnecter pour les futures synchronisations.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowDisconnectModal(null)}
                  className="flex-1 py-2 text-foreground bg-secondary rounded-lg hover:bg-accent transition-colors"
                >
                  Annuler
                </button>
                <button
                  onClick={() => disconnectBank(showDisconnectModal)}
                  disabled={disconnectingId === showDisconnectModal}
                  className="flex-1 py-2 text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {disconnectingId === showDisconnectModal ? (
                    <>
                      <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                      Deconnexion...
                    </>
                  ) : (
                    'Deconnecter'
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast */}
        {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}
      </div>
    </AppLayout>
  );
}
