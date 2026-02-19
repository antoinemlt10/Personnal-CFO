import { Router, Request, Response } from 'express';
import { BUDGET_AGENT_SYSTEM_PROMPT } from '../agent/systemPrompt';
import { AGENT_TOOLS, executeTool } from '../agent/tools';
import { askAgent, askAgentStream, StreamEvent } from '../agent/orchestrator';

const router = Router();

// Types pour les messages
interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

// Types pour la réponse structurée
interface SummaryData {
  income: number;
  expenses: number;
  net: number;
  currency: string;
}

interface ActionSuggestion {
  label: string;
  type: 'budget_suggestion' | 'saving_tip' | 'warning' | 'info';
  category?: string;
  suggestedAmount?: number;
}

interface AgentResponse {
  answer: string;
  summary: SummaryData | null;
  insights: string[];
  actions: ActionSuggestion[];
  toolsUsed: string[];
}

// Extrait les données du summary depuis les résultats des tools
function extractSummary(toolResults: Array<{ name: string; result: unknown }>): SummaryData | null {
  const summaryResult = toolResults.find((t) => t.name === 'get_summary');
  if (!summaryResult || !summaryResult.result) return null;

  const data = summaryResult.result as {
    totalIncome?: number;
    totalExpenses?: number;
    netBalance?: number;
  };

  if (data.totalIncome === undefined) return null;

  return {
    income: data.totalIncome || 0,
    expenses: data.totalExpenses || 0,
    net: data.netBalance || 0,
    currency: 'EUR',
  };
}

// Extrait des insights depuis les résultats des tools
function extractInsights(toolResults: Array<{ name: string; result: unknown }>): string[] {
  const insights: string[] = [];

  // Analyse du budget status
  const budgetResult = toolResults.find((t) => t.name === 'get_budget_status');
  if (budgetResult && budgetResult.result) {
    const data = budgetResult.result as {
      category?: string;
      percentUsed?: number;
      status?: string;
    };
    if (data.percentUsed && data.percentUsed > 80) {
      insights.push(`Attention : ${data.category} atteint ${Math.round(data.percentUsed)}% du budget.`);
    }
  }

  // Analyse du forecast
  const forecastResult = toolResults.find((t) => t.name === 'get_cashflow_forecast');
  if (forecastResult && forecastResult.result) {
    const data = forecastResult.result as {
      projectedEndBalance?: number;
      riskLevel?: string;
    };
    if (data.riskLevel === 'high') {
      insights.push('Fin de mois serrée prévue.');
    } else if (data.projectedEndBalance && data.projectedEndBalance > 500) {
      insights.push('Bonne marge de manœuvre pour ce mois.');
    }
  }

  return insights;
}

// Parse la réponse de l'agent pour extraire les actions (heuristique simple)
function extractActions(response: string): ActionSuggestion[] {
  const actions: ActionSuggestion[] = [];
  const lines = response.split('\n');

  for (const line of lines) {
    // Cherche les lignes qui ressemblent à des actions (commencent par - ou •)
    const actionMatch = line.match(/^[\-•]\s*(.+)/);
    if (actionMatch) {
      const text = actionMatch[1].trim();
      // Cherche un montant dans le texte
      const amountMatch = text.match(/(\d+)\s*€/);
      const amount = amountMatch ? parseInt(amountMatch[1]) : undefined;

      // Détermine le type d'action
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

  return actions.slice(0, 3); // Max 3 actions
}

/**
 * GET /agent/config
 * Retourne la configuration de l'agent (prompt système + tools)
 * Utile pour un frontend qui gère lui-même l'appel à l'API LLM
 */
router.get('/config', (req: Request, res: Response) => {
  return res.json({
    systemPrompt: BUDGET_AGENT_SYSTEM_PROMPT,
    tools: AGENT_TOOLS,
  });
});

/**
 * POST /agent/tool
 * Exécute un tool spécifique (appelé par le LLM via function calling)
 *
 * Body: { tool: string, arguments: object }
 */
router.post('/tool', async (req: Request, res: Response) => {
  try {
    const { tool, arguments: args } = req.body;

    if (!tool || typeof tool !== 'string') {
      return res.status(400).json({ error: 'tool est requis' });
    }

    if (!args || typeof args !== 'object') {
      return res.status(400).json({ error: 'arguments est requis' });
    }

    const result = await executeTool(tool, args);
    return res.json({ result });
  } catch (error) {
    console.error('Erreur POST /agent/tool:', error);
    const message = error instanceof Error ? error.message : 'Erreur interne';
    return res.status(500).json({ error: message });
  }
});

/**
 * POST /agent/chat
 * Point d'entrée principal pour discuter avec l'agent
 *
 * Body: {
 *   message: string,        // Message de l'utilisateur
 *   userId: string,         // ID utilisateur pour les requêtes de données
 *   history?: ChatMessage[] // Historique de conversation (optionnel)
 * }
 *
 * Note: Cette route retourne les infos nécessaires pour appeler un LLM.
 * L'appel au LLM (Claude/OpenAI) doit être fait côté client ou via un service dédié.
 */
router.post('/chat', async (req: Request, res: Response) => {
  try {
    const { message, userId, history = [] } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'message est requis' });
    }

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    // Construit le contexte pour le LLM
    const messages: ChatMessage[] = [
      { role: 'system', content: BUDGET_AGENT_SYSTEM_PROMPT },
      ...history,
      { role: 'user', content: message },
    ];

    // Retourne tout ce qu'il faut pour appeler le LLM
    return res.json({
      messages,
      tools: AGENT_TOOLS,
      userId,
      // Le frontend/service doit appeler l'API LLM avec ces données
      // puis utiliser POST /agent/tool pour exécuter les function calls
    });
  } catch (error) {
    console.error('Erreur POST /agent/chat:', error);
    return res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

/**
 * POST /agent/ask
 * Endpoint principal : envoie un message à l'agent et reçoit sa réponse structurée
 *
 * Body: {
 *   userId: string,          // (obligatoire) ID utilisateur
 *   message: string,         // (obligatoire) Question de l'utilisateur
 *   history?: ChatMessage[], // (optionnel) Historique de conversation
 *   metadata?: {             // (optionnel) Métadonnées client
 *     client?: string,       // ex: "web", "mobile"
 *     lang?: string          // ex: "fr"
 *   }
 * }
 *
 * Response: {
 *   answer: string,          // Réponse complète à afficher
 *   summary: { income, expenses, net, currency } | null,
 *   insights: string[],      // Points clés détectés
 *   actions: ActionSuggestion[],  // Actions suggérées
 *   toolsUsed: string[]      // Tools appelés
 * }
 */
router.post('/ask', async (req: Request, res: Response) => {
  try {
    const { message, userId, conversationId, history = [], language, currency, metadata = {}, context, simulationData } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'message est requis' });
    }

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    console.log(`💬 Agent ask: userId=${userId}, conversationId=${conversationId || 'none'}, language=${language || 'default'}, currency=${currency || 'default'}, context=${context || 'default'}, message="${message.substring(0, 50)}..."`);

    const result = await askAgent(userId, message, history, { conversationId, language, currency, context, simulationData });

    // Construit la réponse structurée
    const structuredResponse: AgentResponse = {
      answer: result.response,
      summary: extractSummary(result.toolResults),
      insights: extractInsights(result.toolResults),
      actions: extractActions(result.response),
      toolsUsed: result.toolsUsed,
    };

    return res.json(structuredResponse);
  } catch (error) {
    console.error('Erreur POST /agent/ask:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erreur interne';
    return res.status(500).json({ error: errorMessage });
  }
});

/**
 * POST /agent/ask-stream
 * Endpoint streaming avec SSE : envoie un message à l'agent et reçoit sa réponse en streaming
 *
 * Body: {
 *   userId: string,          // (obligatoire) ID utilisateur
 *   message: string,         // (obligatoire) Question de l'utilisateur
 *   history?: ChatMessage[], // (optionnel) Historique de conversation
 *   conversationId?: string  // (optionnel) ID de la conversation
 * }
 *
 * SSE Events:
 *   - start: { conversationId?: string }
 *   - token: { content: string }
 *   - tool_start: { tool: string, args: object }
 *   - tool_end: { tool: string, result: object }
 *   - done: { toolsUsed: string[], toolResults: object[] }
 *   - error: { message: string }
 */
router.post('/ask-stream', async (req: Request, res: Response) => {
  try {
    const { message, userId, conversationId, history = [], language, currency, context, simulationData } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'message est requis' });
    }

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    console.log(`💬 Agent ask-stream: userId=${userId}, conversationId=${conversationId || 'none'}, language=${language || 'default'}, currency=${currency || 'default'}, context=${context || 'default'}, message="${message.substring(0, 50)}..."`);

    // Désactive le timeout pour les connexions SSE longues
    req.socket.setTimeout(0);
    req.socket.setNoDelay(true);
    req.socket.setKeepAlive(true);

    // Configure les headers SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Pour nginx
    res.flushHeaders();

    // Envoie un commentaire SSE immédiatement pour garder la connexion active
    res.write(':ok\n\n');

    // Fonction helper pour envoyer un événement SSE
    const sendEvent = (event: StreamEvent) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };

    // Gère la fermeture de connexion côté client (utilise res.on au lieu de req.on)
    let clientClosed = false;
    res.on('close', () => {
      clientClosed = true;
    });

    // Stream les événements depuis le générateur (passe la devise depuis le frontend)
    const stream = askAgentStream(userId, message, history, { conversationId, language, currency, context, simulationData });

    let eventCount = 0;
    try {
      for await (const event of stream) {
        if (clientClosed) break;
        eventCount++;
        sendEvent(event);
      }
    } catch (err) {
      // Ignore les erreurs de write si le client a fermé
      if (!clientClosed) throw err;
    }

    console.log(`✅ Stream finished, sent ${eventCount} events`);
    // Termine le stream SSE
    res.write('data: [DONE]\n\n');
    res.end();
  } catch (error) {
    console.error('Erreur POST /agent/ask-stream:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erreur interne';

    // Si les headers n'ont pas encore été envoyés
    if (!res.headersSent) {
      return res.status(500).json({ error: errorMessage });
    }

    // Sinon envoie l'erreur via SSE
    res.write(`data: ${JSON.stringify({ type: 'error', message: errorMessage })}\n\n`);
    res.end();
  }
});

/**
 * POST /agent/generate-summary
 * Génère un résumé personnalisé de la situation financière pour l'onboarding
 *
 * Body: { userId: string }
 *
 * Response: {
 *   summary: string,         // Résumé personnalisé généré par le LLM
 *   hasData: boolean,        // true si l'utilisateur a des transactions
 *   stats: { income, expenses, net, transactionCount }
 * }
 */
router.post('/generate-summary', async (req: Request, res: Response) => {
  try {
    const { userId } = req.body;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId est requis' });
    }

    // Récupère le résumé financier du mois
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();

    // Compte les transactions du mois
    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startOfMonth, lte: endOfMonth },
      },
    });

    // Si pas de transactions, retourne un flag
    if (transactions.length === 0) {
      await prisma.$disconnect();
      return res.json({
        summary: null,
        hasData: false,
        stats: null,
      });
    }

    // Récupère la devise de l'utilisateur
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { currency: true },
    });
    const currency = user?.currency || 'EUR';
    const currencySymbol = currency === 'EUR' ? '€' : currency === 'USD' ? '$' : currency === 'GBP' ? '£' : currency;

    // Calcule les stats
    let income = 0;
    let expenses = 0;
    const categoryTotals: Record<string, number> = {};

    for (const tx of transactions) {
      if (tx.type === 'credit' || tx.amount > 0) {
        income += Math.abs(tx.amount);
      } else {
        expenses += Math.abs(tx.amount);
        // Track expenses by category
        const cat = tx.category || 'autres';
        categoryTotals[cat] = (categoryTotals[cat] || 0) + Math.abs(tx.amount);
      }
    }

    const net = income - expenses;

    // Find top category (by expenses)
    let topCategory: string | null = null;
    let maxCategoryAmount = 0;
    for (const [cat, total] of Object.entries(categoryTotals)) {
      if (total > maxCategoryAmount) {
        maxCategoryAmount = total;
        topCategory = cat;
      }
    }

    // Calculate monthly average expenses (last 6 months)
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const allRecentTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: sixMonthsAgo },
        OR: [{ type: 'debit' }, { amount: { lt: 0 } }],
      },
    });

    // Group expenses by month
    const monthlyExpenses: Record<string, number> = {};
    for (const tx of allRecentTransactions) {
      const monthKey = `${tx.date.getFullYear()}-${tx.date.getMonth()}`;
      monthlyExpenses[monthKey] = (monthlyExpenses[monthKey] || 0) + Math.abs(tx.amount);
    }

    const monthsWithData = Object.keys(monthlyExpenses).length;
    const totalExpenses6Months = Object.values(monthlyExpenses).reduce((a, b) => a + b, 0);
    const monthlyAvgExpenses = monthsWithData > 0 ? totalExpenses6Months / monthsWithData : 0;

    // Récupère le solde du mois dernier pour comparaison
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

    const lastMonthTransactions = await prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: lastMonthStart, lte: lastMonthEnd },
      },
    });

    let lastMonthNet = 0;
    for (const tx of lastMonthTransactions) {
      if (tx.type === 'credit' || tx.amount > 0) {
        lastMonthNet += Math.abs(tx.amount);
      } else {
        lastMonthNet -= Math.abs(tx.amount);
      }
    }

    // Calcule le % de variation
    let percentChange = 0;
    if (lastMonthNet !== 0) {
      percentChange = Math.round(((net - lastMonthNet) / Math.abs(lastMonthNet)) * 100);
    }

    await prisma.$disconnect();

    // Génère le résumé avec le LLM
    const OpenAI = (await import('openai')).default;
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      // Fallback sans LLM
      const changeText = percentChange >= 0
        ? `en avance de +${percentChange}%`
        : `en retard de ${percentChange}%`;

      return res.json({
        summary: `Ce mois-ci, tu as reçu ${Math.round(income).toLocaleString('fr-FR')} ${currencySymbol} et dépensé ${Math.round(expenses).toLocaleString('fr-FR')} ${currencySymbol}. Tu es ${changeText} par rapport au mois dernier. Que veux-tu savoir ?`,
        hasData: true,
        stats: {
          totalTransactions: transactions.length,
          monthlyAvgExpenses: Math.round(monthlyAvgExpenses * 100) / 100,
          topCategory,
          income: Math.round(income * 100) / 100,
          expenses: Math.round(expenses * 100) / 100,
          net: Math.round(net * 100) / 100,
          percentChange,
          currency,
        },
      });
    }

    const client = new OpenAI({ apiKey });

    const prompt = `Tu es un assistant financier personnel amical. Génère un résumé accueillant en 2-3 phrases de la situation financière de l'utilisateur pour ce mois-ci.

Données du mois :
- Revenus : ${Math.round(income)} ${currencySymbol}
- Dépenses : ${Math.round(expenses)} ${currencySymbol}
- Solde net : ${Math.round(net)} ${currencySymbol}
- Variation vs mois dernier : ${percentChange >= 0 ? '+' : ''}${percentChange}%
- Nombre de transactions : ${transactions.length}

Règles :
- Sois chaleureux et encourageant
- Utilise des émojis avec modération (1-2 max)
- Termine par une invitation à poser une question
- Garde la réponse courte (max 50 mots)
- Utilise le symbole ${currencySymbol} pour les montants`;

    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 150,
      messages: [{ role: 'user', content: prompt }],
    });

    const generatedSummary = completion.choices[0]?.message?.content || '';

    return res.json({
      summary: generatedSummary,
      hasData: true,
      stats: {
        totalTransactions: transactions.length,
        monthlyAvgExpenses: Math.round(monthlyAvgExpenses * 100) / 100,
        topCategory,
        income: Math.round(income * 100) / 100,
        expenses: Math.round(expenses * 100) / 100,
        net: Math.round(net * 100) / 100,
        percentChange,
        currency,
      },
    });
  } catch (error) {
    console.error('Erreur POST /agent/generate-summary:', error);
    const errorMessage = error instanceof Error ? error.message : 'Erreur interne';
    return res.status(500).json({ error: errorMessage });
  }
});

export default router;
