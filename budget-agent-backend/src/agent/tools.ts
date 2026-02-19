import { summaryService } from '../services/summaryService';
import { budgetService } from '../services/budgetService';
import { forecastService } from '../services/forecastService';
import { Period } from '../models/types';

// Définition des tools pour l'agent (format OpenAI/Anthropic function calling)
export const AGENT_TOOLS = [
  {
    name: 'get_summary',
    description: 'Récupère le résumé financier (revenus, dépenses, solde net, répartition par catégorie) pour un utilisateur et une période donnée.',
    parameters: {
      type: 'object',
      properties: {
        userId: {
          type: 'string',
          description: "L'identifiant de l'utilisateur",
        },
        period: {
          type: 'string',
          enum: ['this_month', 'last_month', 'last_3_months', 'this_year'],
          description: 'La période à analyser (par défaut: this_month)',
        },
      },
      required: ['userId'],
    },
  },
  {
    name: 'get_budget_status',
    description: "Récupère le statut d'un budget pour une catégorie spécifique : budget alloué vs dépenses réelles.",
    parameters: {
      type: 'object',
      properties: {
        userId: {
          type: 'string',
          description: "L'identifiant de l'utilisateur",
        },
        category: {
          type: 'string',
          description: 'La catégorie de dépense (ex: restaurants, courses, transport)',
        },
        period: {
          type: 'string',
          enum: ['this_month', 'last_month', 'last_3_months', 'this_year'],
          description: 'La période à analyser',
        },
      },
      required: ['userId', 'category'],
    },
  },
  {
    name: 'get_cashflow_forecast',
    description: 'Récupère une prévision de cashflow (estimation du solde de fin de mois basée sur les dépenses récurrentes).',
    parameters: {
      type: 'object',
      properties: {
        userId: {
          type: 'string',
          description: "L'identifiant de l'utilisateur",
        },
        period: {
          type: 'string',
          enum: ['this_month', 'last_month'],
          description: 'La période pour la prévision',
        },
      },
      required: ['userId'],
    },
  },
];

// Exécute un tool et retourne le résultat
export async function executeTool(
  toolName: string,
  args: Record<string, unknown>
): Promise<unknown> {
  const userId = args.userId as string;
  const period = (args.period as Period) || 'this_month';

  switch (toolName) {
    case 'get_summary':
      return await summaryService.getSummary(userId, period);

    case 'get_budget_status':
      const category = args.category as string;
      return await budgetService.getBudgetStatus(userId, category, period);

    case 'get_cashflow_forecast':
      return await forecastService.getCashflowForecast(userId, period);

    default:
      throw new Error(`Tool inconnu: ${toolName}`);
  }
}
