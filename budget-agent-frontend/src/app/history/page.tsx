'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AppLayout } from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { Toast, useToast } from '@/components/Toast';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  preview: string | null;
  messageCount: number;
}

export default function HistoryPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [filteredConversations, setFilteredConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const router = useRouter();
  const { user } = useAuth();
  const { toast, showToast, hideToast } = useToast();
  const userId = user?.id || DEMO_USER_ID;

  // Charge toutes les conversations
  const fetchConversations = useCallback(async () => {
    setIsLoading(true);
    try {
      // Essaie d'abord l'API backend
      try {
        const res = await fetch(`${API_URL}/api/conversations?userId=${userId}&limit=100`);
        if (res.ok) {
          const data = await res.json();
          if (data.conversations && data.conversations.length > 0) {
            setConversations(data.conversations);
            setFilteredConversations(data.conversations);
            setIsLoading(false);
            return;
          }
        }
      } catch (apiError) {
        console.warn('API conversations non disponible, utilisation de localStorage');
      }
      
      // Fallback sur localStorage (mode FAKE_DATA)
      const { getConversations } = await import('@/lib/conversationStorage');
      const localConversations = getConversations(userId);
      setConversations(localConversations);
      setFilteredConversations(localConversations);
    } catch (error) {
      console.error('Erreur chargement conversations:', error);
      setConversations([]);
      setFilteredConversations([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Rafraîchit l'historique périodiquement (toutes les 3 secondes) pour capturer les nouvelles conversations
  useEffect(() => {
    const interval = setInterval(() => {
      fetchConversations();
    }, 3000);
    return () => clearInterval(interval);
  }, [fetchConversations]);

  // Filtre les conversations par recherche
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredConversations(conversations);
    } else {
      const query = searchQuery.toLowerCase();
      setFilteredConversations(
        conversations.filter(
          (c) =>
            c.title.toLowerCase().includes(query) ||
            (c.preview && c.preview.toLowerCase().includes(query))
        )
      );
    }
  }, [searchQuery, conversations]);

  // Supprime une conversation
  const handleDelete = async (id: string) => {
    try {
      // Essaie de supprimer via l'API
      try {
        const res = await fetch(`${API_URL}/api/conversations/${id}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          // Supprime aussi de localStorage
          const { deleteConversation } = await import('@/lib/conversationStorage');
          deleteConversation(id);
          setConversations((prev) => prev.filter((c) => c.id !== id));
          setDeleteConfirmId(null);
          showToast('Conversation supprimée', 'success');
          return;
        }
      } catch (apiError) {
        console.warn('API suppression non disponible, suppression depuis localStorage');
      }
      
      // Fallback sur localStorage
      const { deleteConversation } = await import('@/lib/conversationStorage');
      deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      setDeleteConfirmId(null);
      showToast('Conversation supprimée', 'success');
    } catch (error) {
      console.error('Erreur suppression:', error);
      showToast('Erreur lors de la suppression', 'error');
    }
  };

  // Formate la date relative (cohérent avec la sidebar)
  const formatRelativeDate = (dateStr: string): string => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return "À l'instant";
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    if (diffDays < 7) return `Il y a ${diffDays}j`;
    return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  };

  return (
    <AppLayout>
      <div className="p-4 sm:p-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-2xl font-bold text-gray-900">Historique des conversations</h1>
            <Link
              href="/"
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Nouvelle conversation
            </Link>
          </div>

          {/* Barre de recherche */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher dans l'historique..."
              className="w-full px-4 py-3 pl-10 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 bg-white"
            />
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Liste des conversations */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-200 p-4 animate-pulse">
                <div className="h-5 bg-gray-200 rounded w-1/3 mb-2" />
                <div className="h-4 bg-gray-100 rounded w-2/3 mb-3" />
                <div className="h-3 bg-gray-100 rounded w-1/4" />
              </div>
            ))}
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">💬</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {searchQuery ? 'Aucun résultat' : 'Aucune conversation'}
            </h3>
            <p className="text-gray-500 mb-6">
              {searchQuery
                ? 'Essayez avec d\'autres mots-clés'
                : 'Commencez une nouvelle conversation avec votre assistant financier'}
            </p>
            {!searchQuery && (
              <Link
                href="/"
                className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors"
              >
                Démarrer une conversation
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredConversations.map((conv) => (
              <div
                key={conv.id}
                className="bg-white rounded-xl border border-gray-200 hover:border-blue-200 hover:shadow-md transition-all"
              >
                <div className="p-4 flex items-start justify-between gap-4">
                  {/* Contenu cliquable */}
                  <Link href={`/?conversation=${conv.id}`} className="flex-1 min-w-0">
                    <h3 className="font-medium text-gray-900 truncate mb-1">
                      {conv.title}
                    </h3>
                    {conv.preview && (
                      <p className="text-sm text-gray-500 line-clamp-2 mb-2">
                        {conv.preview}
                      </p>
                    )}
                    <div className="flex items-center gap-4 text-xs text-gray-400">
                      <span>{formatRelativeDate(conv.updatedAt)}</span>
                      {conv.messageCount > 0 && (
                        <span>{conv.messageCount} message{conv.messageCount > 1 ? 's' : ''}</span>
                      )}
                    </div>
                  </Link>

                  {/* Bouton supprimer */}
                  <div className="relative">
                    {deleteConfirmId === conv.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleDelete(conv.id)}
                          className="px-3 py-1.5 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700 transition-colors"
                        >
                          Confirmer
                        </button>
                        <button
                          onClick={() => setDeleteConfirmId(null)}
                          className="px-3 py-1.5 bg-gray-200 text-gray-700 text-xs font-medium rounded-lg hover:bg-gray-300 transition-colors"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeleteConfirmId(conv.id)}
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Supprimer"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Stats en bas */}
        {!isLoading && conversations.length > 0 && (
          <div className="mt-8 text-center text-sm text-gray-400">
            {filteredConversations.length} conversation{filteredConversations.length > 1 ? 's' : ''}
            {searchQuery && ` sur ${conversations.length}`}
          </div>
        )}

        {/* Toast */}
        {toast && (
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={hideToast}
          />
        )}
      </div>
    </AppLayout>
  );
}
