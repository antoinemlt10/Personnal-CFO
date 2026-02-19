'use client';

import { useState, useRef, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChatMessage } from '@/components/ChatMessage';
import { StreamingMessage, StreamingMessagePlaceholder } from '@/components/StreamingMessage';
import { Onboarding } from '@/components/Onboarding';
import { Toast, useToast } from '@/components/Toast';
import { AppLayout } from '@/components/AppLayout';
import { ContextualSuggestions } from '@/components/ContextualSuggestions';
import { askAgentStream, AgentResponse, ActionSuggestion } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/hooks/useTranslation';
import { useSimulationData } from '@/context/SimulationContext';
import { 
  generateTitleFromMessage, 
  saveConversation, 
  updateConversationTitle,
  incrementMessageCount,
  saveMessages
} from '@/lib/conversationStorage';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

// ID utilisateur par défaut pour le mode démo
const DEMO_USER_ID = 'user-test-001';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  actions?: ActionSuggestion[];
}

// Wrapper component avec Suspense pour useSearchParams
export default function ChatPageWrapper() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 dark:border-blue-400" />
      </div>
    }>
      <ChatPage />
    </Suspense>
  );
}

function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [toolsInProgress, setToolsInProgress] = useState<string[]>([]);
  const [summary, setSummary] = useState<AgentResponse['summary']>(null);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isLoadingConversation, setIsLoadingConversation] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { toast, showToast, hideToast } = useToast();
  const { user } = useAuth();
  const { settings } = useSettings();
  const { t, language } = useTranslation();
  const { simulationData } = useSimulationData();
  const previousCurrencyRef = useRef<string | null>(null);
  const searchParams = useSearchParams();
  const initialConversationLoadedRef = useRef(false);
  
  // Récupérer les query params pour la redirection depuis le Simulator
  const source = searchParams.get('source');
  const questionParam = searchParams.get('question');

  // Utilise l'ID de l'utilisateur connecté ou l'ID démo
  const userId = user?.id || DEMO_USER_ID;

  // Questions rapides avec traductions
  const QUICK_QUESTIONS = useMemo(() => [
    { icon: '💸', label: t.quickQuestions.whereMoneyGoes, message: t.quickQuestions.whereMoneyGoes },
    { icon: '📅', label: t.quickQuestions.endOfMonth, message: t.quickQuestions.endOfMonth },
    { icon: '🍽️', label: t.quickQuestions.restaurantBudget, message: t.quickQuestions.restaurantBudget },
    { icon: '💰', label: t.quickQuestions.mySavings, message: t.quickQuestions.mySavings },
  ], [t, language]);

  // Crée une nouvelle conversation
  const createConversation = async (): Promise<string | null> => {
    try {
      const res = await fetch(`${API_URL}/api/conversations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        const data = await res.json();
        return data.conversation.id;
      }
    } catch (error) {
      console.error('Erreur création conversation:', error);
    }
    return null;
  };

  // Charge une conversation existante
  const loadConversation = useCallback(async (id: string) => {
    setIsLoadingConversation(true);
    try {
      // Essaie d'abord l'API backend
      try {
        const res = await fetch(`${API_URL}/api/conversations/${id}`);
        if (res.ok) {
          const data = await res.json();
          const loadedMessages: Message[] = data.conversation.messages.map((m: { role: string; content: string }) => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          }));
          setMessages(loadedMessages);
          setConversationId(id);
          setShowOnboarding(false);
          setIsLoadingConversation(false);
          return;
        }
      } catch (apiError) {
        console.warn('API conversation non disponible, utilisation de localStorage');
      }
      
      // Fallback sur localStorage (mode FAKE_DATA)
      const { getConversationWithMessages } = await import('@/lib/conversationStorage');
      const conversation = getConversationWithMessages(id, userId);
      
      if (conversation && conversation.messages.length > 0) {
        const loadedMessages: Message[] = conversation.messages.map((m) => ({
          role: m.role,
          content: m.content,
        }));
        setMessages(loadedMessages);
        setConversationId(id);
        setShowOnboarding(false);
      } else {
        showToast('Conversation non trouvée', 'error');
      }
    } catch (error) {
      console.error('Erreur chargement conversation:', error);
      showToast(t.errors.generic, 'error');
    } finally {
      setIsLoadingConversation(false);
    }
  }, [showToast, userId]);

  // Charge une conversation depuis l'URL au montage
  useEffect(() => {
    const convParam = searchParams.get('conversation');
    if (convParam && !initialConversationLoadedRef.current) {
      initialConversationLoadedRef.current = true;
      loadConversation(convParam);
    }
  }, [searchParams, loadConversation]);

  // Gérer la redirection depuis le Budget Simulator
  useEffect(() => {
    if (source === 'simulator' && questionParam && !input) {
      // Pré-remplir le champ avec la question
      const decodedQuestion = decodeURIComponent(questionParam);
      setInput(decodedQuestion);
      
      // Masquer l'onboarding si on vient du Simulator
      setShowOnboarding(false);
    }
  }, [source, questionParam, input]);

  // Auto-scroll dans le conteneur de chat
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Masque l'onboarding
  useEffect(() => {
    if (messages.length > 0) {
      setShowOnboarding(false);
    }
  }, [messages]);

  // Reset le chat quand la devise change
  useEffect(() => {
    // Ne pas reset au premier chargement
    if (previousCurrencyRef.current === null) {
      previousCurrencyRef.current = settings.currency;
      return;
    }

    // Si la devise a changé, reset le chat
    if (previousCurrencyRef.current !== settings.currency) {
      previousCurrencyRef.current = settings.currency;
      setMessages([]);
      setShowOnboarding(true);
      setSummary(null);
      setConversationId(null);
      showToast(`Devise changée en ${settings.currency}. Conversation réinitialisée.`, 'info');
    }
  }, [settings.currency, showToast]);

  const sendMessage = useCallback(async (messageText: string) => {
    if (!messageText.trim() || isLoading || isStreaming) return;

    const userMessage = messageText.trim();
    setInput('');
    
    // Ajoute le message utilisateur immédiatement à l'UI
    const userMessageObj = { role: 'user' as const, content: userMessage };
    setMessages((prev) => [...prev, userMessageObj]);
    
    setIsLoading(true);
    setIsStreaming(true);
    setStreamingContent('');
    setToolsInProgress([]);

    let accumulatedContent = '';
    let finalActions: ActionSuggestion[] = [];

    try {
      // Crée une conversation si c'est le premier message
      let currentConvId = conversationId;
      const isFirstMessage = messages.length === 0;
      
      if (!currentConvId) {
        currentConvId = await createConversation();
        if (currentConvId) {
          setConversationId(currentConvId);
          
          // Sauvegarde la conversation dans localStorage avec le titre généré
          const title = generateTitleFromMessage(userMessage);
          saveConversation({
            id: currentConvId,
            userId: userId,
            title: title,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            messageCount: 0,
          });
          
          // Met à jour le titre sur le backend (pour le mode réel)
          try {
            await fetch(`${API_URL}/api/conversations/${currentConvId}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ title }),
            });
          } catch (error) {
            console.error('Erreur mise à jour titre conversation:', error);
          }
        }
      } else if (isFirstMessage) {
        // Si c'est le premier message d'une conversation existante, met à jour le titre
        const title = generateTitleFromMessage(userMessage);
        updateConversationTitle(currentConvId, title);
        
        // Met à jour le titre sur le backend (pour le mode réel)
        try {
          await fetch(`${API_URL}/api/conversations/${currentConvId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title }),
          });
        } catch (error) {
          console.error('Erreur mise à jour titre conversation:', error);
        }
      }

      const history = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      await askAgentStream(
        {
          userId: userId,
          message: userMessage,
          history,
          currency: settings.currency,
          language: settings.language,
          conversationId: currentConvId || undefined,
          // Passer les données de simulation si on vient du Simulator
          context: source === 'simulator' && simulationData ? 'simulation' : undefined,
          simulationData: source === 'simulator' && simulationData ? simulationData : undefined,
        },
        {
          onStart: (convId) => {
            if (convId && !conversationId) {
              setConversationId(convId);
            }
            setIsLoading(false);
          },
          onToken: (token) => {
            accumulatedContent += token;
            setStreamingContent(accumulatedContent);
          },
          onToolStart: (tool) => {
            setToolsInProgress((prev) => [...prev, tool]);
          },
          onToolEnd: (tool) => {
            setToolsInProgress((prev) => prev.filter((t) => t !== tool));
          },
          onDone: (toolsUsed, toolResults) => {
            // Parse actions from the response
            finalActions = parseActionsFromResponse(accumulatedContent);

            const assistantMessage = {
              role: 'assistant' as const,
              content: accumulatedContent,
              actions: finalActions,
            };
            
            // Met à jour les messages avec la réponse de l'assistant
            setMessages((prev) => {
              const updatedMessages = [...prev, assistantMessage];
              
              // Sauvegarde tous les messages dans localStorage
              if (currentConvId) {
                incrementMessageCount(currentConvId);
                saveMessages(currentConvId, updatedMessages.map(m => ({
                  role: m.role,
                  content: m.content,
                })));
              }
              
              return updatedMessages;
            });
            
            setIsStreaming(false);
            setStreamingContent('');
            setToolsInProgress([]);
          },
          onError: (error) => {
            setMessages((prev) => [
              ...prev,
              {
                role: 'assistant',
                content: `${t.errors.generic}: ${error}`,
              },
            ]);
            setIsStreaming(false);
            setIsLoading(false);
            setStreamingContent('');
            setToolsInProgress([]);
          },
        }
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : t.errors.generic;
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `${t.errors.generic}: ${errorMessage}`,
        },
      ]);
      setIsStreaming(false);
      setStreamingContent('');
      setToolsInProgress([]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, isStreaming, messages, userId, settings.currency, conversationId, t]);

  // Parse les actions depuis la réponse de l'agent
  const parseActionsFromResponse = (response: string): ActionSuggestion[] => {
    const actions: ActionSuggestion[] = [];
    const lines = response.split('\n');

    for (const line of lines) {
      const actionMatch = line.match(/^[\-•]\s*(.+)/);
      if (actionMatch) {
        const text = actionMatch[1].trim();
        const amountMatch = text.match(/(\d+)\s*€/);
        const amount = amountMatch ? parseInt(amountMatch[1]) : undefined;

        let type: ActionSuggestion['type'] = 'info';
        if (text.toLowerCase().includes('limite') || text.toLowerCase().includes('budget')) {
          type = 'budget_suggestion';
        } else if (text.toLowerCase().includes('côté') || text.toLowerCase().includes('économi')) {
          type = 'saving_tip';
        } else if (text.toLowerCase().includes('attention') || text.toLowerCase().includes('évite')) {
          type = 'warning';
        }

        actions.push({
          label: text,
          type,
          suggestedAmount: amount,
        });
      }
    }

    return actions.slice(0, 3);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessage(input);
  };

  const handleQuickQuestion = (message: string) => {
    sendMessage(message);
  };

  const handleActionClick = (action: ActionSuggestion) => {
    console.log('Action cliquée:', action);
    showToast('Action enregistrée. Bientôt disponible !', 'success');
  };

  const handleGetStarted = () => {
    setShowOnboarding(false);
    document.querySelector<HTMLInputElement>('input[type="text"]')?.focus();
  };

  const handleNewConversation = () => {
    setMessages([]);
    setShowOnboarding(true);
    setSummary(null);
    setConversationId(null);
    showToast(t.nav.newConversation, 'info');
    // Rafraîchit l'historique après un court délai pour que la sidebar se mette à jour
    setTimeout(() => {
      // La sidebar se rafraîchira automatiquement via son useEffect
    }, 500);
  };

  const handleSelectConversation = (id: string) => {
    if (id !== conversationId) {
      loadConversation(id);
    }
  };

  return (
    <AppLayout
      onNewConversation={handleNewConversation}
      showSummaryBadge
      currentConversationId={conversationId || undefined}
      onSelectConversation={handleSelectConversation}
    >
      {/* Container principal avec hauteur calculée (100vh - header - summary) */}
      <div className="flex flex-col h-[calc(100vh-130px)]">
        {/* Zone scrollable principale */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto bg-background"
        >
          {/* Messages & chat - conteneur centré avec max-width */}
          <div className="p-4 sm:p-6 max-w-4xl mx-auto w-full box-border">
            {/* Badge "Depuis Budget Simulator" */}
            {source === 'simulator' && (
              <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 rounded-xl flex items-start gap-3">
                <span className="text-2xl">📊</span>
                <div className="flex-1">
                  <p className="font-medium text-blue-900 dark:text-blue-300">
                    {language === 'en' ? 'Budget Simulation Discussion' : 'Discussion sur ta simulation budget'}
                  </p>
                  <p className="text-sm text-blue-700 dark:text-blue-400 mt-1">
                    {language === 'en'
                      ? 'You\'re discussing your budget simulation. The AI has access to your modified budgets.'
                      : 'Tu discutes de ta simulation budget. L\'IA a accès à tes budgets modifiés.'}
                  </p>
                </div>
              </div>
            )}

            {/* Loading conversation */}
            {isLoadingConversation && (
              <div className="flex justify-center py-8">
                <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
              </div>
            )}

            {/* Onboarding */}
            {!isLoadingConversation && showOnboarding && messages.length === 0 && (
              <Onboarding
                userId={userId}
                onGetStarted={handleGetStarted}
                onExampleClick={sendMessage}
              />
            )}

            {/* Suggestions contextuelles */}
            {!isLoadingConversation && !showOnboarding && messages.length > 0 && (
              <ContextualSuggestions
                userId={userId}
                onSuggestionClick={(suggestion) => sendMessage(suggestion.text)}
              />
            )}

            {/* Messages */}
            {!isLoadingConversation && messages.map((message, index) => (
              <ChatMessage
                key={index}
                role={message.role}
                content={message.content}
                actions={message.actions}
                onActionClick={handleActionClick}
              />
            ))}

            {/* Message en streaming */}
            {isStreaming && (
              <StreamingMessage
                content={streamingContent}
                isStreaming={true}
                toolsInProgress={toolsInProgress}
                onActionClick={handleActionClick}
              />
            )}

            {/* Indicateur de chargement (avant le streaming) */}
            {isLoading && !isStreaming && <StreamingMessagePlaceholder />}

            <div ref={chatEndRef} />
          </div>
        </div>

        {/* Input - fixe en bas */}
        <div className="bg-card border-t border-border p-4 flex-shrink-0">
          <div className="max-w-4xl mx-auto">
            <form onSubmit={handleSubmit}>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    source === 'simulator'
                      ? (language === 'en' ? 'Analyze my budget simulation...' : 'Analyse ma simulation budget...')
                      : t.chat.placeholder
                  }
                  className="flex-1 px-4 py-3 border border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent text-foreground bg-background placeholder:text-muted-foreground"
                  disabled={isLoading || isStreaming || isLoadingConversation}
                />
                <button
                  type="submit"
                  disabled={isLoading || isStreaming || isLoadingConversation || !input.trim()}
                  className="px-6 py-3 bg-blue-600 dark:bg-blue-500 text-white font-medium rounded-xl hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isLoading || isStreaming ? (
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                  ) : (
                    t.common.send
                  )}
                </button>
              </div>
            </form>

            {/* Questions rapides */}
            <div className="flex flex-wrap gap-2 mt-3">
              {QUICK_QUESTIONS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => handleQuickQuestion(q.message)}
                  disabled={isLoading || isStreaming || isLoadingConversation}
                  className="flex items-center gap-2 px-4 py-2 text-sm bg-secondary text-secondary-foreground rounded-full hover:bg-accent hover:text-accent-foreground hover:shadow-sm active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <span>{q.icon}</span>
                  <span>{q.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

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
