import OpenAI from 'openai';
import { BUDGET_AGENT_SYSTEM_PROMPT, SIMULATION_SYSTEM_PROMPT } from './systemPrompt';
import { AGENT_TOOLS, executeTool } from './tools';
import { PrismaClient } from '@prisma/client';
import { CURRENCY_SYMBOLS } from '../utils/currency';

// ==========================================
// FAKE DATA MODE FOR DEMO
// ==========================================
const USE_FAKE_DATA = true;

const prisma = new PrismaClient();

// Types
interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ToolCallResult {
  name: string;
  args: Record<string, unknown>;
  result: unknown;
}

interface AskResult {
  response: string;
  toolsUsed: string[];
  toolResults: ToolCallResult[];
}

interface AskOptions {
  conversationId?: string;
  language?: string;
  currency?: string; // Devise sélectionnée par l'utilisateur dans le frontend
  context?: string; // 'simulation' ou undefined
  simulationData?: {
    categories: Array<{
      name: string;
      recommended: number;
      current: number;
      difference: number;
    }>;
    totalRecommended: number;
    totalCurrent: number;
    totalDifference: number;
  } | null;
}

// Convertit nos tools au format OpenAI
function convertToolsToOpenAIFormat(): OpenAI.Chat.Completions.ChatCompletionTool[] {
  return AGENT_TOOLS.map((tool) => ({
    type: 'function' as const,
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
    },
  }));
}

// Noms des langues pour le prompt
const LANGUAGE_NAMES: Record<string, string> = {
  fr: 'French',
  en: 'English',
  es: 'Spanish',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  zh: 'Chinese',
  ja: 'Japanese',
  ko: 'Korean',
  ar: 'Arabic',
};

/**
 * Récupère les préférences utilisateur (devise et langue)
 * @param userId - ID de l'utilisateur
 * @param overrideCurrency - Devise à utiliser en priorité (depuis le frontend)
 */
async function getUserPreferences(userId: string, overrideCurrency?: string): Promise<{ currency: string; symbol: string; language: string; languageName: string }> {
  // FAKE DATA MODE - retourne des préférences par défaut sans accéder à la DB
  if (USE_FAKE_DATA) {
    // Utilise la devise passée depuis le frontend si disponible
    const currency = overrideCurrency || 'EUR';
    const symbol = CURRENCY_SYMBOLS[currency as keyof typeof CURRENCY_SYMBOLS] || currency;
    console.log(`[Orchestrator] Using FAKE user preferences for demo, currency: ${currency}`);
    return {
      currency,
      symbol,
      language: 'fr',
      languageName: 'French',
    };
  }

  // En mode réel, utilise la devise passée en priorité, sinon celle de la DB
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { currency: true, language: true },
  });
  const currency = overrideCurrency || user?.currency || 'EUR';
  const symbol = CURRENCY_SYMBOLS[currency as keyof typeof CURRENCY_SYMBOLS] || currency;
  const language = user?.language || 'fr';
  const languageName = LANGUAGE_NAMES[language] || 'French';
  return { currency, symbol, language, languageName };
}

// Alias pour compatibilité
async function getUserCurrency(userId: string): Promise<{ currency: string; symbol: string }> {
  const prefs = await getUserPreferences(userId);
  return { currency: prefs.currency, symbol: prefs.symbol };
}

/**
 * Sauvegarde un message dans la conversation
 */
async function saveMessage(conversationId: string, role: string, content: string): Promise<void> {
  // FAKE DATA MODE - skip database operations
  if (USE_FAKE_DATA) {
    console.log(`[Orchestrator] FAKE MODE: Would save ${role} message to conversation ${conversationId}`);
    return;
  }

  await prisma.message.create({
    data: {
      conversationId,
      role,
      content,
    },
  });

  // Met à jour updatedAt de la conversation
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { updatedAt: new Date() },
  });
}

/**
 * Génère un titre pour une conversation basé sur le premier message
 */
async function generateConversationTitle(conversationId: string, firstMessage: string): Promise<void> {
  // Génère un titre court basé sur les premiers mots (max 50 caractères)
  const trimmedMessage = firstMessage.trim();
  const words = trimmedMessage.split(/\s+/).slice(0, 8).join(' ');
  let title = words.length > 50 ? words.substring(0, 47) + '...' : words;
  
  // Si le titre est vide ou trop court, utilise un titre par défaut
  if (!title || title.length < 3) {
    title = 'Nouvelle conversation';
  }

  // FAKE DATA MODE - on simule la mise à jour mais on ne peut pas vraiment persister
  if (USE_FAKE_DATA) {
    console.log(`[Orchestrator] FAKE MODE: Would update conversation ${conversationId} title to "${title}"`);
    // En mode FAKE_DATA, on retourne le titre généré pour que le frontend puisse le mettre à jour
    return;
  }

  // Mode réel : met à jour le titre dans la DB
  await prisma.conversation.update({
    where: { id: conversationId },
    data: { title },
  });
}

/**
 * Orchestre une conversation avec GPT-4 en mode function calling
 */
export async function askAgent(
  userId: string,
  message: string,
  history: ChatMessage[] = [],
  options: AskOptions = {}
): Promise<AskResult> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error('OPENAI_API_KEY non configurée dans .env');
  }

  const client = new OpenAI({ apiKey });
  const tools = convertToolsToOpenAIFormat();
  const toolsUsed: string[] = [];
  const toolResults: ToolCallResult[] = [];

  // Récupère les préférences de l'utilisateur (utilise la devise du frontend si fournie)
  const userPrefs = await getUserPreferences(userId, options.currency);

  // Utilise la langue de la requête si fournie, sinon celle de l'utilisateur
  const language = options.language || userPrefs.language;
  const languageName = LANGUAGE_NAMES[language] || LANGUAGE_NAMES[userPrefs.language] || 'French';
  const { currency, symbol } = userPrefs;

  // Construit le prompt système avec la devise et la langue
  const preferencesPrompt = `

CRITIQUE - DEVISE OBLIGATOIRE:
L'utilisateur a sélectionné la devise ${currency} (symbole: ${symbol}).
TU DOIS ABSOLUMENT utiliser UNIQUEMENT cette devise pour TOUS les montants dans ta réponse.
RÈGLE STRICTE : Tous les montants doivent être affichés avec le symbole ${symbol}.
Exemples corrects : "300 ${symbol}", "1 500 ${symbol}", "2,50 ${symbol}"
Exemples INCORRECTS à NE JAMAIS utiliser : "300 €" (si ${symbol} ≠ €), "300$" (si ${symbol} ≠ $), etc.
Si tu mentionnes un montant sans symbole, ajoute TOUJOURS ${symbol} après le nombre.
NE MÉLANGE JAMAIS plusieurs devises dans la même réponse.
Si l'utilisateur demande explicitement une autre devise, tu peux alors l'utiliser, sinon utilise TOUJOURS ${currency} (${symbol}).

CRITIQUE - LANGUE OBLIGATOIRE:
Tu DOIS répondre UNIQUEMENT en ${languageName} (code: ${language}).
Toutes tes réponses, analyses et suggestions doivent être dans cette langue.
N'utilise JAMAIS une autre langue que ${languageName}.
`;

  // Utilise le prompt de simulation si on est en contexte simulation
  let baseSystemPrompt = BUDGET_AGENT_SYSTEM_PROMPT;
  let simulationContext = '';

  if (options.context === 'simulation' && options.simulationData) {
    baseSystemPrompt = SIMULATION_SYSTEM_PROMPT;
    
    // Formate les données de simulation pour le contexte
    const { categories, totalRecommended, totalCurrent, totalDifference } = options.simulationData;
    
    const categoriesText = categories
      .map(cat => {
        const sign = cat.difference >= 0 ? '+' : '';
        return `${cat.name}: ${cat.recommended}${symbol} → ${cat.current}${symbol} (${sign}${cat.difference}${symbol})`;
      })
      .join('\n');
    
    simulationContext = `

## DONNÉES DE SIMULATION ACTUELLES

L'utilisateur a modifié son budget. Voici les changements :

${categoriesText}

RÉSUMÉ :
- Budget total recommandé : ${totalRecommended}${symbol}
- Budget total simulé : ${totalCurrent}${symbol}
- Différence totale : ${totalDifference >= 0 ? '+' : ''}${totalDifference}${symbol} ${totalDifference < 0 ? '(économies)' : '(dépenses supplémentaires)'}

Analyse ces changements et donne des conseils personnalisés basés sur cette simulation.
`;
  }

  const systemPrompt = baseSystemPrompt + preferencesPrompt + simulationContext;

  // Si on a un conversationId, sauvegarde le message utilisateur
  if (options.conversationId) {
    await saveMessage(options.conversationId, 'user', message);

    // Si c'est le premier message (historique vide), génère un titre
    if (history.length === 0) {
      await generateConversationTitle(options.conversationId, message);
    }
  }

  // Construit l'historique des messages au format OpenAI
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...history.map((msg) => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
    })),
    { role: 'user', content: message },
  ];

  // Boucle de conversation avec tool use
  let continueLoop = true;
  let finalResponse = '';

  while (continueLoop) {
    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 1024,
      tools,
      messages,
    });

    const choice = response.choices[0];
    const assistantMessage = choice.message;

    // Traite la réponse
    if (choice.finish_reason === 'tool_calls' && assistantMessage.tool_calls) {
      // GPT-4 veut utiliser des tools
      messages.push(assistantMessage);

      for (const toolCall of assistantMessage.tool_calls) {
        if (toolCall.type !== 'function') continue;
        const toolName = toolCall.function.name;
        const toolInput = JSON.parse(toolCall.function.arguments);

        // Injecte userId dans les arguments
        const argsWithUserId = { ...toolInput, userId };

        console.log(`🔧 Exécution tool: ${toolName}`, argsWithUserId);
        toolsUsed.push(toolName);

        try {
          const result = await executeTool(toolName, argsWithUserId);
          toolResults.push({ name: toolName, args: argsWithUserId, result });
          messages.push({
            role: 'tool',
            tool_call_id: toolCall.id,
            content: JSON.stringify(result),
          });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
          toolResults.push({ name: toolName, args: argsWithUserId, result: { error: errorMessage } });
          messages.push({
            role: 'tool',
            tool_call_id: toolCall.id,
            content: JSON.stringify({ error: errorMessage }),
          });
        }
      }

    } else {
      // Réponse finale (stop)
      continueLoop = false;
      finalResponse = assistantMessage.content || '';
    }
  }

  // Sauvegarde la réponse de l'assistant
  if (options.conversationId && finalResponse) {
    await saveMessage(options.conversationId, 'assistant', finalResponse);
  }

  return {
    response: finalResponse,
    toolsUsed,
    toolResults,
  };
}

/**
 * Type pour les événements SSE
 */
export type StreamEvent =
  | { type: 'start'; conversationId?: string }
  | { type: 'token'; content: string }
  | { type: 'tool_start'; tool: string; args: Record<string, unknown> }
  | { type: 'tool_end'; tool: string; result: unknown }
  | { type: 'done'; toolsUsed: string[]; toolResults: ToolCallResult[] }
  | { type: 'error'; message: string };

/**
 * Orchestre une conversation avec GPT-4 en mode streaming avec SSE
 */
export async function* askAgentStream(
  userId: string,
  message: string,
  history: ChatMessage[] = [],
  options: AskOptions = {}
): AsyncGenerator<StreamEvent> {
  // Yield start event IMMEDIATELY to keep connection alive
  yield { type: 'start', conversationId: options.conversationId };

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    yield { type: 'error', message: 'OPENAI_API_KEY non configurée dans .env' };
    return;
  }

  const client = new OpenAI({ apiKey });
  const tools = convertToolsToOpenAIFormat();
  const toolsUsed: string[] = [];
  const toolResults: ToolCallResult[] = [];

  // Récupère les préférences de l'utilisateur (utilise la devise du frontend si fournie)
  const userPrefs = await getUserPreferences(userId, options.currency);

  // Utilise la langue de la requête si fournie, sinon celle de l'utilisateur
  const language = options.language || userPrefs.language;
  const languageName = LANGUAGE_NAMES[language] || LANGUAGE_NAMES[userPrefs.language] || 'French';
  const { currency, symbol } = userPrefs;

  // Construit le prompt système avec la devise et la langue
  const preferencesPrompt = `

CRITIQUE - DEVISE OBLIGATOIRE:
L'utilisateur a sélectionné la devise ${currency} (symbole: ${symbol}).
TU DOIS ABSOLUMENT utiliser UNIQUEMENT cette devise pour TOUS les montants dans ta réponse.
RÈGLE STRICTE : Tous les montants doivent être affichés avec le symbole ${symbol}.
Exemples corrects : "300 ${symbol}", "1 500 ${symbol}", "2,50 ${symbol}"
Exemples INCORRECTS à NE JAMAIS utiliser : "300 €" (si ${symbol} ≠ €), "300$" (si ${symbol} ≠ $), etc.
Si tu mentionnes un montant sans symbole, ajoute TOUJOURS ${symbol} après le nombre.
NE MÉLANGE JAMAIS plusieurs devises dans la même réponse.
Si l'utilisateur demande explicitement une autre devise, tu peux alors l'utiliser, sinon utilise TOUJOURS ${currency} (${symbol}).

CRITIQUE - LANGUE OBLIGATOIRE:
Tu DOIS répondre UNIQUEMENT en ${languageName} (code: ${language}).
Toutes tes réponses, analyses et suggestions doivent être dans cette langue.
N'utilise JAMAIS une autre langue que ${languageName}.
`;

  // Utilise le prompt de simulation si on est en contexte simulation
  let baseSystemPrompt = BUDGET_AGENT_SYSTEM_PROMPT;
  let simulationContext = '';

  if (options.context === 'simulation' && options.simulationData) {
    baseSystemPrompt = SIMULATION_SYSTEM_PROMPT;
    
    // Formate les données de simulation pour le contexte
    const { categories, totalRecommended, totalCurrent, totalDifference } = options.simulationData;
    
    const categoriesText = categories
      .map(cat => {
        const sign = cat.difference >= 0 ? '+' : '';
        return `${cat.name}: ${cat.recommended}${symbol} → ${cat.current}${symbol} (${sign}${cat.difference}${symbol})`;
      })
      .join('\n');
    
    simulationContext = `

## DONNÉES DE SIMULATION ACTUELLES

L'utilisateur a modifié son budget. Voici les changements :

${categoriesText}

RÉSUMÉ :
- Budget total recommandé : ${totalRecommended}${symbol}
- Budget total simulé : ${totalCurrent}${symbol}
- Différence totale : ${totalDifference >= 0 ? '+' : ''}${totalDifference}${symbol} ${totalDifference < 0 ? '(économies)' : '(dépenses supplémentaires)'}

Analyse ces changements et donne des conseils personnalisés basés sur cette simulation.
`;
  }

  const systemPrompt = baseSystemPrompt + preferencesPrompt + simulationContext;

  // Si on a un conversationId, sauvegarde le message utilisateur
  if (options.conversationId) {
    await saveMessage(options.conversationId, 'user', message);

    // Si c'est le premier message (historique vide), génère un titre
    if (history.length === 0) {
      await generateConversationTitle(options.conversationId, message);
    }
  }

  // Construit l'historique des messages au format OpenAI
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
    ...history.map((msg) => ({
      role: msg.role as 'user' | 'assistant',
      content: msg.content,
    })),
    { role: 'user', content: message },
  ];

  // Boucle de conversation avec tool use
  let continueLoop = true;
  let fullResponse = '';

  while (continueLoop) {
    // Première passe : vérifier si des tools sont nécessaires (non-streaming)
    const checkResponse = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 1024,
      tools,
      messages,
    });

    const checkChoice = checkResponse.choices[0];
    const checkMessage = checkChoice.message;

    if (checkChoice.finish_reason === 'tool_calls' && checkMessage.tool_calls) {
      // GPT-4 veut utiliser des tools - on les exécute
      messages.push(checkMessage);

      for (const toolCall of checkMessage.tool_calls) {
        if (toolCall.type !== 'function') continue;
        const toolName = toolCall.function.name;
        const toolInput = JSON.parse(toolCall.function.arguments);

        // Injecte userId dans les arguments
        const argsWithUserId = { ...toolInput, userId };

        console.log(`🔧 Exécution tool: ${toolName}`, argsWithUserId);
        toolsUsed.push(toolName);

        yield { type: 'tool_start', tool: toolName, args: argsWithUserId };

        try {
          const result = await executeTool(toolName, argsWithUserId);
          toolResults.push({ name: toolName, args: argsWithUserId, result });
          messages.push({
            role: 'tool',
            tool_call_id: toolCall.id,
            content: JSON.stringify(result),
          });
          yield { type: 'tool_end', tool: toolName, result };
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
          toolResults.push({ name: toolName, args: argsWithUserId, result: { error: errorMessage } });
          messages.push({
            role: 'tool',
            tool_call_id: toolCall.id,
            content: JSON.stringify({ error: errorMessage }),
          });
          yield { type: 'tool_end', tool: toolName, result: { error: errorMessage } };
        }
      }
    } else {
      // Pas de tools - on stream la réponse finale
      continueLoop = false;

      const stream = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        max_tokens: 1024,
        messages,
        stream: true,
      });

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          fullResponse += content;
          yield { type: 'token', content };
        }
      }
    }
  }

  // Sauvegarde la réponse de l'assistant
  if (options.conversationId && fullResponse) {
    await saveMessage(options.conversationId, 'assistant', fullResponse);
  }

  yield { type: 'done', toolsUsed, toolResults };
}
