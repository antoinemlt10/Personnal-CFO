/**
 * Types pour les simulations budgétaires sauvegardées
 */

export interface BudgetSimulation {
  id: string; // UUID
  userId: string;
  name: string; // "Budget serré - Restauration réduite"
  createdAt: string; // ISO date string
  updatedAt: string; // ISO date string
  
  categories: Array<{
    name: string; // "loyer", "courses", etc
    recommended: number; // Budgets originaux/recommandés
    simulated: number; // Budgets modifiés/simulés
    difference: number; // simulated - recommended
  }>;
  
  metadata: {
    totalRecommended: number; // 3173 €
    totalSimulated: number; // 2953 €
    totalSavings: number; // -220 € (négatif = économies)
    salary?: number; // Revenu mensuel utilisé
    location?: string; // Localisation utilisée
    templateType?: string; // Type de template (conservative, balanced, ambitious)
    notes?: string; // Notes utilisateur optionnelles
  };
}

export interface CreateSimulationRequest {
  name: string;
  categories: BudgetSimulation['categories'];
  metadata: BudgetSimulation['metadata'];
}
