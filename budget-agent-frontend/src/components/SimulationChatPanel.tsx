'use client';

import { useState, useEffect, useRef } from 'react';
import {
  type SimulationSummary,
  type BudgetNudge,
  getNudgeIcon,
  getNudgeColorClasses,
} from '@/lib/simulationUtils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  isLoading?: boolean;
}

interface BudgetCategory {
  category: string;
  recommended: number;
  current: number;
  difference: number;
}

interface SimulationChatPanelProps {
  simulationSummary: SimulationSummary | null;
  nudges: BudgetNudge[];
  budgetCategories: BudgetCategory[]; // Données complètes de simulation
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  language?: 'fr' | 'en';
}

/**
 * Generate the initial agent prompt based on simulation data
 */
function generateSimulationPrompt(
  summary: SimulationSummary,
  nudges: BudgetNudge[],
  language: 'fr' | 'en'
): string {
  const nudgesSummary = nudges
    .filter(n => n.severity !== 'info')
    .map(n => `- ${n.title}: ${n.message}`)
    .join('\n');

  if (language === 'en') {
    return `Based on my budget simulation:
- Monthly income: ${summary.income}
- Rent: ${summary.rent} (${Math.round((summary.rent / summary.income) * 100)}%)
- Groceries: ${summary.groceries}
- Transport: ${summary.transport}
- Restaurants: ${summary.restaurants}
- Savings: ${summary.savings} (${summary.savingsRate}%)

50/30/20 breakdown:
- Needs: ${summary.needsShare}%
- Wants: ${summary.wantsShare}%
- Savings: ${summary.savingsShare}%

${nudgesSummary ? `Alerts detected:\n${nudgesSummary}` : ''}

Give me personalized advice to optimize my budget.`;
  }

  return `Voici ma simulation de budget :
- Revenus mensuels : ${summary.income} €
- Loyer : ${summary.rent} € (${Math.round((summary.rent / summary.income) * 100)}%)
- Courses : ${summary.groceries} €
- Transport : ${summary.transport} €
- Restaurants : ${summary.restaurants} €
- Épargne : ${summary.savings} € (${summary.savingsRate}%)

Répartition 50/30/20 :
- Besoins : ${summary.needsShare}%
- Envies : ${summary.wantsShare}%
- Épargne : ${summary.savingsShare}%

${nudgesSummary ? `Alertes détectées :\n${nudgesSummary}` : ''}

Donne-moi des conseils personnalisés pour optimiser mon budget.`;
}

export function SimulationChatPanel({
  simulationSummary,
  nudges,
  budgetCategories,
  isOpen,
  onClose,
  userId,
  language = 'fr',
}: SimulationChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when new messages arrive
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initialize chat with simulation data when panel opens
  useEffect(() => {
    if (isOpen && simulationSummary && !hasInitialized) {
      const prompt = generateSimulationPrompt(simulationSummary, nudges, language);
      handleSendMessage(prompt, true);
      setHasInitialized(true);
    }
  }, [isOpen, simulationSummary, hasInitialized, nudges, language]);

  // Reset when simulation changes
  useEffect(() => {
    if (simulationSummary) {
      setHasInitialized(false);
      setMessages([]);
    }
  }, [simulationSummary?.income, simulationSummary?.rent, simulationSummary?.savings]);

  // Focus input when panel opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const handleSendMessage = async (content: string, isInitial = false) => {
    if (!content.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: content.trim(),
      timestamp: new Date(),
    };

    // For initial message, show a summary instead of the full prompt
    const displayMessage = isInitial
      ? (language === 'fr' ? 'Analyse mon budget et donne-moi des conseils personnalisés.' : 'Analyze my budget and give me personalized advice.')
      : content.trim();

    setMessages(prev => [...prev, { ...userMessage, content: displayMessage }]);
    setInput('');
    setIsLoading(true);

    // Add loading message
    const loadingMessage: ChatMessage = {
      id: `loading-${Date.now()}`,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      isLoading: true,
    };
    setMessages(prev => [...prev, loadingMessage]);

    try {
      // Build conversation history
      const history = messages.map(m => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      }));

      // Préparer les données de simulation pour le backend
      const simulationData = budgetCategories.length > 0 ? {
        categories: budgetCategories.map(cat => ({
          name: cat.category,
          recommended: cat.recommended,
          current: cat.current,
          difference: cat.difference,
        })),
        totalRecommended: budgetCategories.reduce((sum, cat) => sum + cat.recommended, 0),
        totalCurrent: budgetCategories.reduce((sum, cat) => sum + cat.current, 0),
        totalDifference: budgetCategories.reduce((sum, cat) => sum + cat.difference, 0),
      } : null;

      // Debug: Log les données envoyées
      console.log('📤 Envoi message au backend:', {
        endpoint: `${API_URL}/api/agent/ask`,
        userId,
        message: content.trim().substring(0, 50) + '...',
        context: 'simulation',
        hasSimulationData: !!simulationData,
        categoriesCount: simulationData?.categories?.length || 0,
      });

      const response = await fetch(`${API_URL}/api/agent/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          message: content.trim(),
          history,
          language,
          context: 'simulation', // Indiquer qu'on est en mode simulation
          simulationData, // Passer les données de simulation
        }),
      });

      // Debug: Log le statut de la réponse
      console.log('📡 Statut HTTP:', response.status, response.statusText);

      if (!response.ok) {
        throw new Error('Failed to get response');
      }

      const data = await response.json();

      // Debug: Log la réponse complète pour diagnostiquer
      console.log('📨 Réponse API complète:', data);
      console.log('💬 Message de l\'IA (answer):', data.answer);
      console.log('📊 Données de simulation envoyées:', simulationData);

      // Replace loading message with actual response
      // Le backend retourne "answer", pas "response"
      setMessages(prev => {
        const filtered = prev.filter(m => !m.isLoading);
        return [
          ...filtered,
          {
            id: `assistant-${Date.now()}`,
            role: 'assistant',
            content: data.answer || data.response || (language === 'fr' ? 'Désolé, je n\'ai pas pu analyser votre budget.' : 'Sorry, I could not analyze your budget.'),
            timestamp: new Date(),
          },
        ];
      });
    } catch (error) {
      console.error('Chat error:', error);
      // Replace loading with error message
      setMessages(prev => {
        const filtered = prev.filter(m => !m.isLoading);
        return [
          ...filtered,
          {
            id: `error-${Date.now()}`,
            role: 'assistant',
            content: language === 'fr'
              ? 'Désolé, une erreur s\'est produite. Veuillez réessayer.'
              : 'Sorry, an error occurred. Please try again.',
            timestamp: new Date(),
          },
        ];
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(input);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 dark:bg-black/70">
      <div className="bg-card rounded-2xl w-full max-w-2xl h-[80vh] flex flex-col shadow-2xl border border-border">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
              <span className="text-white text-lg">🤖</span>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">
                {language === 'fr' ? 'Chat de simulation' : 'Simulation Chat'}
              </h2>
              <p className="text-xs text-muted-foreground">
                {language === 'fr' ? 'Votre conseiller budget IA' : 'Your AI budget advisor'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Nudges summary bar (if any critical/warning) */}
        {nudges.filter(n => n.severity !== 'info').length > 0 && (
          <div className="px-4 py-2 bg-secondary border-b border-border flex gap-2 overflow-x-auto">
            {nudges.filter(n => n.severity !== 'info').slice(0, 3).map(nudge => {
              const colors = getNudgeColorClasses(nudge.severity);
              return (
                <span
                  key={nudge.id}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${colors.bg} ${colors.text} whitespace-nowrap`}
                >
                  {getNudgeIcon(nudge.severity)} {nudge.title}
                </span>
              );
            })}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && !isLoading && (
            <div className="text-center py-8 text-muted-foreground">
              <div className="text-4xl mb-3">💬</div>
              <p className="text-sm">
                {language === 'fr'
                  ? 'L\'agent va analyser votre simulation...'
                  : 'The agent will analyze your simulation...'}
              </p>
            </div>
          )}

          {messages.map(message => (
            <div
              key={message.id}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                  message.role === 'user'
                    ? 'bg-blue-600 dark:bg-blue-500 text-white'
                    : 'bg-card border border-border text-foreground'
                }`}
              >
                {message.isLoading ? (
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {language === 'fr' ? 'Analyse en cours...' : 'Analyzing...'}
                    </span>
                  </div>
                ) : (
                  <div className="text-sm whitespace-pre-wrap">{message.content}</div>
                )}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="p-4 border-t border-border">
          <div className="flex gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={language === 'fr' ? 'Posez une question sur votre budget...' : 'Ask a question about your budget...'}
              rows={1}
              className="flex-1 px-4 py-3 border border-input bg-background rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent text-foreground placeholder:text-muted-foreground"
              disabled={isLoading}
            />
            <button
              onClick={() => handleSendMessage(input)}
              disabled={isLoading || !input.trim()}
              className="px-4 py-3 bg-blue-600 dark:bg-blue-500 text-white rounded-xl hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>
          <p className="text-xs text-muted-foreground mt-2 text-center">
            {language === 'fr'
              ? 'Appuyez sur Entrée pour envoyer'
              : 'Press Enter to send'}
          </p>
        </div>
      </div>
    </div>
  );
}
