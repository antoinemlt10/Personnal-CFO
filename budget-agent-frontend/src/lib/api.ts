// Configuration de l'API
// Le backend tourne sur le port 3000 par défaut
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

// Types pour l'API
export interface SummaryData {
  income: number;
  expenses: number;
  net: number;
  currency: string;
}

export interface ActionSuggestion {
  label: string;
  type: 'budget_suggestion' | 'saving_tip' | 'warning' | 'info';
  category?: string;
  suggestedAmount?: number;
}

export interface AgentResponse {
  answer: string;
  summary: SummaryData | null;
  insights: string[];
  actions: ActionSuggestion[];
  toolsUsed: string[];
}

export interface AskAgentParams {
  userId: string;
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  currency?: string;
  language?: string;  // Language code (fr, en, es, etc.) for agent responses
  conversationId?: string;
  context?: string;  // 'simulation' or undefined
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

/**
 * Envoie un message à l'agent et récupère sa réponse
 */
export async function askAgent(params: AskAgentParams): Promise<AgentResponse> {
  const response = await fetch(`${API_BASE_URL}/api/agent/ask`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Erreur réseau' }));
    throw new Error(error.error || `Erreur ${response.status}`);
  }

  return response.json();
}

// Types pour le streaming SSE
export type StreamEvent =
  | { type: 'start'; conversationId?: string }
  | { type: 'token'; content: string }
  | { type: 'tool_start'; tool: string; args: Record<string, unknown> }
  | { type: 'tool_end'; tool: string; result: unknown }
  | { type: 'done'; toolsUsed: string[]; toolResults: ToolResult[] }
  | { type: 'error'; message: string };

export interface ToolResult {
  name: string;
  args: Record<string, unknown>;
  result: unknown;
}

export interface StreamCallbacks {
  onStart?: (conversationId?: string) => void;
  onToken?: (token: string) => void;
  onToolStart?: (tool: string, args: Record<string, unknown>) => void;
  onToolEnd?: (tool: string, result: unknown) => void;
  onDone?: (toolsUsed: string[], toolResults: ToolResult[]) => void;
  onError?: (error: string) => void;
}

/**
 * Envoie un message à l'agent et reçoit la réponse en streaming via SSE
 */
export async function askAgentStream(
  params: AskAgentParams,
  callbacks: StreamCallbacks
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/agent/ask-stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Erreur réseau' }));
    throw new Error(error.error || `Erreur ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('Streaming non supporté par le navigateur');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // Parse les événements SSE
    const lines = buffer.split('\n');
    buffer = lines.pop() || ''; // Garde le reste pour le prochain chunk

    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const data = line.slice(6).trim();

        if (data === '[DONE]') {
          return;
        }

        try {
          const event: StreamEvent = JSON.parse(data);

          switch (event.type) {
            case 'start':
              callbacks.onStart?.(event.conversationId);
              break;
            case 'token':
              callbacks.onToken?.(event.content);
              break;
            case 'tool_start':
              callbacks.onToolStart?.(event.tool, event.args);
              break;
            case 'tool_end':
              callbacks.onToolEnd?.(event.tool, event.result);
              break;
            case 'done':
              callbacks.onDone?.(event.toolsUsed, event.toolResults);
              break;
            case 'error':
              callbacks.onError?.(event.message);
              break;
          }
        } catch (e) {
          console.error('Erreur parsing SSE:', e, data);
        }
      }
    }
  }
}
