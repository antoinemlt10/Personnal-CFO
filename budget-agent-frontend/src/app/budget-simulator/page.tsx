'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/AppLayout';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useTranslation } from '@/hooks/useTranslation';
import { Toast, useToast } from '@/components/Toast';
import { useSimulationData } from '@/context/SimulationContext';
import {
  CostOfLivingProfileId,
  getCostOfLivingProfilesList,
  getCostOfLivingProfile,
  getCostDifferenceLabel,
  adjustForCostOfLiving,
  type CostOfLivingProfile,
  type SupportedCountry,
  getCountry,
  getCity,
  getCitiesByCountry,
  adjustForInternationalCostOfLiving,
} from '@/lib/costOfLiving';
import { LocationSelector } from '@/components/LocationSelector';
import { SimulationChatPanel } from '@/components/SimulationChatPanel';
import { CategoryInsightDrawer } from '@/components/CategoryInsightDrawer';
import { useAlerts } from '@/context/AlertsContext';
import {
  type SimulationSummary,
  type BudgetNudge,
  type NudgeCategory,
  buildSimulationSummary,
  getBudgetNudges,
} from '@/lib/simulationUtils';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const DEMO_USER_ID = 'user-test-001';

type SimulatorMode = 'budget' | 'whatif' | 'comparator' | 'compare-scenarios';
type TemplateType = 'conservative' | 'balanced' | 'ambitious';

interface BudgetTemplate {
  type: TemplateType;
  allocations: Record<string, number>;
}

interface BudgetCategory {
  category: string;
  recommended: number;
  current: number;
  difference: number;
}

interface SimulationResult {
  monthlyImpact: number;
  yearlyImpact: number;
  projectedSavings: number;
  projectedWealth: number;
  goalImpacts: Array<{
    goalId: string;
    goalTitle: string;
    currentMonthsToGoal: number;
    newMonthsToGoal: number;
    monthsSaved: number;
  }>;
}

interface SavedScenario {
  id: string;
  name: string;
  description: string | null;
  baseSalary: number;
  location: string;
  templateType: string | null;
  budgetChanges: Record<string, number>;
  durationMonths: number;
  projectedSavings: number | null;
  projectedWealth: number | null;
  createdAt: string;
}

interface NationalAverage {
  category: string;
  average: number;
  userAmount: number;
  difference: number;
  percentDiff: number;
}

interface QuickScenario {
  id: string;
  name: string;
  icon: string;
  changes: Record<string, number>;
}

// Location mode: French zones or International
type LocationMode = 'france_zones' | 'international';

// Scenario for A/B comparison
interface ComparisonScenario {
  id: 'A' | 'B';
  name: string;
  salary: number;
  // French zone mode
  locationProfile: CostOfLivingProfileId;
  // International mode
  country: SupportedCountry;
  city: string;
  locationMode: LocationMode;
  templateType: TemplateType;
}

// Category icons
const CATEGORY_ICONS: Record<string, string> = {
  loyer: '🏠',
  rent: '🏠',
  courses: '🛒',
  groceries: '🛒',
  transport: '🚗',
  abonnements: '📱',
  subscriptions: '📱',
  restaurants: '🍽️',
  loisirs: '🎉',
  leisure: '🎉',
  epargne: '💰',
  savings: '💰',
  autres: '📦',
  others: '📦',
};

// ==========================================
// LOCAL BUDGET CALCULATION LOGIC
// ==========================================

// Budget allocation percentages per template (% of salary)
const BUDGET_TEMPLATES: Record<TemplateType, Record<string, number>> = {
  conservative: {
    loyer: 30,
    courses: 15,
    transport: 10,
    abonnements: 5,
    restaurants: 5,
    loisirs: 5,
    epargne: 25,
    autres: 5,
  },
  balanced: {
    loyer: 33,
    courses: 15,
    transport: 10,
    abonnements: 6,
    restaurants: 8,
    loisirs: 8,
    epargne: 15,
    autres: 5,
  },
  ambitious: {
    loyer: 35,
    courses: 12,
    transport: 8,
    abonnements: 7,
    restaurants: 10,
    loisirs: 12,
    epargne: 10,
    autres: 6,
  },
};

// Fake current spending (simulates user's actual spending)
// Cohérent avec les données de savings/page.tsx (monthlyExpenses: 2700, monthlySavings: 500)
// Total dépenses: 2700€, Épargne: 500€, Revenus: 3200€
const FAKE_CURRENT_SPENDING: Record<string, number> = {
  loyer: 1035,
  courses: 491,
  transport: 227,
  abonnements: 180,
  restaurants: 221,
  loisirs: 150,
  epargne: 500,
  autres: 196, // Ajusté pour que le total dépenses = 2700€
};

/**
 * Compute budget recommendations based on salary, location, and template
 * Supports both French zone profiles and international country/city mode
 */
function computeBudgets(
  salary: number,
  locationProfile: CostOfLivingProfileId,
  templateType: TemplateType,
  mode: LocationMode = 'france_zones',
  country?: SupportedCountry,
  city?: string
): BudgetCategory[] {
  const template = BUDGET_TEMPLATES[templateType];
  const categories: BudgetCategory[] = [];

  for (const [category, percentage] of Object.entries(template)) {
    // Base amount from salary percentage
    const baseAmount = (salary * percentage) / 100;

    // Apply cost of living adjustment for relevant categories
    const categoryKey = category as keyof CostOfLivingProfile['categoryMultipliers'];
    let recommended: number;

    if (mode === 'international' && country && city) {
      // Use international cost of living indices
      recommended = adjustForInternationalCostOfLiving(baseAmount, categoryKey, country, city);
    } else {
      // Use French zone profiles (legacy)
      recommended = adjustForCostOfLiving(baseAmount, categoryKey, locationProfile);
    }

    const current = FAKE_CURRENT_SPENDING[category] || 0;
    const difference = current - recommended;

    categories.push({
      category,
      recommended: Math.round(recommended),
      current,
      difference: Math.round(difference),
    });
  }

  return categories;
}

/**
 * Compute simulation results locally
 */
function computeSimulation(
  budgetChanges: Record<string, number>,
  durationMonths: number
): SimulationResult {
  const monthlyImpact = Object.values(budgetChanges).reduce((sum, val) => sum + val, 0);
  const yearlyImpact = monthlyImpact * 12;
  // Cohérent avec les données de savings/page.tsx et useDashboard.ts
  const currentMonthlySavings = 500;
  const projectedSavings = (currentMonthlySavings - monthlyImpact) * durationMonths;
  const currentWealth = 15000;
  const projectedWealth = currentWealth + projectedSavings;

  const goalImpacts = [
    {
      goalId: 'goal-1',
      goalTitle: 'Fonds d\'urgence',
      currentMonthsToGoal: 12,
      newMonthsToGoal: Math.max(1, Math.round(12 - (monthlyImpact > 0 ? -2 : 2))),
      monthsSaved: monthlyImpact > 0 ? -2 : 2,
    },
    {
      goalId: 'goal-2',
      goalTitle: 'Vacances été',
      currentMonthsToGoal: 6,
      newMonthsToGoal: Math.max(1, Math.round(6 - (monthlyImpact > 0 ? -1 : 1))),
      monthsSaved: monthlyImpact > 0 ? -1 : 1,
    },
  ];

  return {
    monthlyImpact: -monthlyImpact,
    yearlyImpact: -yearlyImpact,
    projectedSavings,
    projectedWealth,
    goalImpacts,
  };
}

// National averages data (INSEE-style data for France)
const NATIONAL_AVERAGES: Record<string, number> = {
  loyer: 850,
  courses: 400,
  transport: 200,
  abonnements: 120,
  restaurants: 150,
  loisirs: 180,
  epargne: 350,
  autres: 150,
};

// Quick scenarios for What-If mode
const LOCAL_QUICK_SCENARIOS: QuickScenario[] = [
  {
    id: 'reduce-restaurants',
    icon: '📉',
    name: 'Réduire les restos de 30%',
    changes: { restaurants: -66 },
  },
  {
    id: 'cancel-subscriptions',
    icon: '📱',
    name: 'Annuler 2 abonnements',
    changes: { abonnements: -30 },
  },
  {
    id: 'bike-to-work',
    icon: '🚴',
    name: 'Vélo au travail',
    changes: { transport: -100 },
  },
  {
    id: 'meal-prep',
    icon: '🍱',
    name: 'Meal prep le dimanche',
    changes: { courses: -80, restaurants: -50 },
  },
  {
    id: 'increase-savings',
    icon: '💰',
    name: 'Épargner 100€ de plus',
    changes: { epargne: 100, loisirs: -50, autres: -50 },
  },
  {
    id: 'frugal-month',
    icon: '🌿',
    name: 'Mois frugal',
    changes: { restaurants: -100, loisirs: -80 },
  },
];

/**
 * Compute national averages comparison locally
 */
function computeNationalAverages(
  salary: number,
  locationProfile: CostOfLivingProfileId
): NationalAverage[] {
  const salaryMultiplier = salary / 2500;
  const profile = getCostOfLivingProfile(locationProfile);

  return Object.entries(NATIONAL_AVERAGES).map(([category, baseAverage]) => {
    // Adjust national average for salary bracket and location
    const categoryKey = category as keyof CostOfLivingProfile['categoryMultipliers'];
    const locationMultiplier = profile.categoryMultipliers[categoryKey] || 1.0;
    const average = Math.round(baseAverage * Math.min(salaryMultiplier, 1.5) * locationMultiplier);
    const userAmount = FAKE_CURRENT_SPENDING[category] || 0;
    const difference = userAmount - average;
    const percentDiff = average > 0 ? Math.round((difference / average) * 100) : 0;

    return {
      category,
      average,
      userAmount,
      difference,
      percentDiff,
    };
  });
}

export default function BudgetSimulatorPage() {
  const { user } = useAuth();
  const { formatAmount, settings } = useSettings();
  const { t } = useTranslation();
  const { toast, showToast, hideToast } = useToast();
  const { setAlerts } = useAlerts();
  const { setSimulationData } = useSimulationData();
  const router = useRouter();
  const userId = user?.id || DEMO_USER_ID;

  // Mode state
  const [activeMode, setActiveMode] = useState<SimulatorMode>('budget');

  // Budget by Salary states
  const [salary, setSalary] = useState(2500);
  const [locationProfile, setLocationProfile] = useState<CostOfLivingProfileId>('grande_ville');
  // International location states
  const [locationMode, setLocationMode] = useState<LocationMode>('international');
  const [selectedCountry, setSelectedCountry] = useState<SupportedCountry>('france');
  const [selectedCity, setSelectedCity] = useState<string>('paris');
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateType>('balanced');
  const [templates, setTemplates] = useState<BudgetTemplate[]>([]);
  const [budgetCategories, setBudgetCategories] = useState<BudgetCategory[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);

  // What-If states
  const [whatIfChanges, setWhatIfChanges] = useState<Record<string, number>>({});
  const [simulationDuration, setSimulationDuration] = useState(12);
  const [simulationResult, setSimulationResult] = useState<SimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [quickScenarios, setQuickScenarios] = useState<QuickScenario[]>([]);

  // Saved scenarios
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [scenarioName, setScenarioName] = useState('');
  const [scenarioDescription, setScenarioDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Comparator states
  const [nationalAverages, setNationalAverages] = useState<NationalAverage[]>([]);
  const [isLoadingAverages, setIsLoadingAverages] = useState(false);

  // A/B Scenario comparison states
  const [scenarioA, setScenarioA] = useState<ComparisonScenario>({
    id: 'A',
    name: 'Situation actuelle',
    salary: 2500,
    locationProfile: 'grande_ville',
    country: 'france',
    city: 'paris',
    locationMode: 'international',
    templateType: 'balanced',
  });
  const [scenarioB, setScenarioB] = useState<ComparisonScenario>({
    id: 'B',
    name: 'Nouvelle situation',
    salary: 3000,
    locationProfile: 'grande_metropole',
    country: 'spain',
    city: 'barcelona',
    locationMode: 'international',
    templateType: 'balanced',
  });
  const [activeScenarioTab, setActiveScenarioTab] = useState<'A' | 'B'>('A');

  // Loading state
  const [isLoading, setIsLoading] = useState(true);

  // Chat panel state
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Category insight drawer state
  const [selectedCategoryForInsight, setSelectedCategoryForInsight] = useState<string | null>(null);
  const [isInsightDrawerOpen, setIsInsightDrawerOpen] = useState(false);

  // Budget simulation save state
  const [showSaveSimulationModal, setShowSaveSimulationModal] = useState(false);
  const [simulationName, setSimulationName] = useState('');
  const [isSavingSimulation, setIsSavingSimulation] = useState(false);

  // Get all location profiles for the selector
  const locationProfiles = getCostOfLivingProfilesList();

  // Build simulation summary and nudges
  const simulationSummary: SimulationSummary | null = useMemo(() => {
    if (budgetCategories.length === 0) return null;
    return buildSimulationSummary(
      salary,
      budgetCategories,
      locationMode === 'international' ? selectedCountry : undefined,
      locationMode === 'international' ? selectedCity : undefined
    );
  }, [salary, budgetCategories, locationMode, selectedCountry, selectedCity]);

  const budgetNudges: BudgetNudge[] = useMemo(() => {
    if (!simulationSummary) return [];
    return getBudgetNudges(simulationSummary, settings.language === 'en' ? 'en' : 'fr');
  }, [simulationSummary, settings.language]);

  // Sync alerts with global context
  useEffect(() => {
    setAlerts(budgetNudges);
  }, [budgetNudges, setAlerts]);

  // Map category names to nudge categories for badge display
  const categoryToNudgeMap: Record<string, NudgeCategory> = {
    loyer: 'rent',
    rent: 'rent',
    restaurants: 'restaurants',
    loisirs: 'leisure',
    leisure: 'leisure',
    epargne: 'savings',
    savings: 'savings',
    transport: 'transport',
  };

  // Check if a category has an alert (for badge display)
  const getCategoryAlertSeverity = (categoryId: string): BudgetNudge['severity'] | null => {
    const nudgeCategory = categoryToNudgeMap[categoryId.toLowerCase()];
    if (!nudgeCategory) return null;
    const alert = budgetNudges.find(n => n.category === nudgeCategory && n.severity !== 'info');
    return alert?.severity || null;
  };

  // Get category for insight drawer
  const selectedCategoryData = useMemo(() => {
    if (!selectedCategoryForInsight) return null;
    return budgetCategories.find(c => c.category === selectedCategoryForInsight) || null;
  }, [selectedCategoryForInsight, budgetCategories]);

  // Handle category click for insight
  const handleCategoryClick = (categoryId: string) => {
    setSelectedCategoryForInsight(categoryId);
    setIsInsightDrawerOpen(true);
  };

  // Get category label from translations
  const getCategoryLabel = (category: string): string => {
    const key = category.toLowerCase() as keyof typeof t.simulator;
    return t.simulator[key] || category;
  };

  // Get template description
  const getTemplateDescription = (type: TemplateType): string => {
    switch (type) {
      case 'conservative':
        return t.simulator.templateConservativeDesc;
      case 'balanced':
        return t.simulator.templateBalancedDesc;
      case 'ambitious':
        return t.simulator.templateAmbitiousDesc;
      default:
        return '';
    }
  };

  // Get template label
  const getTemplateLabel = (type: TemplateType): string => {
    switch (type) {
      case 'conservative':
        return t.simulator.templateConservative;
      case 'balanced':
        return t.simulator.templateBalanced;
      case 'ambitious':
        return t.simulator.templateAmbitious;
      default:
        return type;
    }
  };

  // Fetch templates
  const fetchTemplates = useCallback(async () => {
    try {
      setIsLoadingTemplates(true);
      const res = await fetch(`${API_URL}/api/simulator/templates`);
      if (res.ok) {
        const data = await res.json();
        setTemplates(data.templates || []);
      }
    } catch (error) {
      console.error('Error fetching templates:', error);
    } finally {
      setIsLoadingTemplates(false);
    }
  }, []);

  // Fetch saved scenarios
  const fetchSavedScenarios = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/simulator/scenarios?userId=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setSavedScenarios(data.scenarios || []);
      }
    } catch (error) {
      console.error('Error fetching saved scenarios:', error);
    }
  }, [userId]);

  // Initial data fetch
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setQuickScenarios(LOCAL_QUICK_SCENARIOS);
      const initialBudget = computeBudgets(salary, locationProfile, selectedTemplate, locationMode, selectedCountry, selectedCity);
      setBudgetCategories(initialBudget);
      await Promise.all([fetchTemplates(), fetchSavedScenarios()]);
      setIsLoading(false);
    };
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchTemplates, fetchSavedScenarios]);

  // Compute budget locally when salary/location/template changes
  useEffect(() => {
    if (activeMode === 'budget') {
      const computed = computeBudgets(salary, locationProfile, selectedTemplate, locationMode, selectedCountry, selectedCity);
      setBudgetCategories(computed);
    }
  }, [activeMode, salary, locationProfile, selectedTemplate, locationMode, selectedCountry, selectedCity]);

  // Reset city when country changes
  useEffect(() => {
    const cities = getCitiesByCountry(selectedCountry);
    if (cities.length > 0 && !cities.find(c => c.id === selectedCity)) {
      setSelectedCity(cities[0].id);
    }
  }, [selectedCountry, selectedCity]);

  // Compute national averages locally when in comparator mode
  useEffect(() => {
    if (activeMode === 'comparator') {
      const averages = computeNationalAverages(salary, locationProfile);
      setNationalAverages(averages);
    }
  }, [activeMode, salary, locationProfile]);

  // Apply template
  const handleApplyTemplate = () => {
    if (!confirm(t.simulator.applyTemplateConfirm)) return;
    const computed = computeBudgets(salary, locationProfile, selectedTemplate);
    setBudgetCategories(computed);
    const profile = getCostOfLivingProfile(locationProfile);
    showToast(
      `Budget "${selectedTemplate}" appliqué pour ${profile.label}`,
      'success'
    );
  };

  // Simulate scenario
  const handleSimulate = () => {
    if (Object.keys(whatIfChanges).length === 0) {
      showToast('Sélectionnez au moins un changement à simuler', 'warning');
      return;
    }
    setIsSimulating(true);
    setTimeout(() => {
      const result = computeSimulation(whatIfChanges, simulationDuration);
      setSimulationResult(result);
      setIsSimulating(false);
    }, 300);
  };

  // Apply quick scenario
  const handleApplyQuickScenario = (scenario: QuickScenario) => {
    setWhatIfChanges(scenario.changes);
    // Auto-simulate
    setIsSimulating(true);
    setTimeout(() => {
      const result = computeSimulation(scenario.changes, simulationDuration);
      setSimulationResult(result);
      setIsSimulating(false);
    }, 300);
  };

  // Save budget simulation (from budget mode)
  const handleSaveBudgetSimulation = async () => {
    if (!simulationName.trim()) {
      showToast(settings.language === 'en' ? 'Please enter a simulation name' : 'Veuillez entrer un nom pour la simulation', 'error');
      return;
    }

    if (budgetCategories.length === 0) {
      showToast(settings.language === 'en' ? 'No budget data to save' : 'Aucune donnée de budget à sauvegarder', 'error');
      return;
    }

    try {
      setIsSavingSimulation(true);

      // Préparer les données de simulation
      const simulationData = {
        name: simulationName.trim(),
        categories: budgetCategories.map(cat => ({
          name: cat.category,
          recommended: cat.recommended,
          simulated: cat.current,
          difference: cat.difference,
        })),
        metadata: {
          totalRecommended: budgetCategories.reduce((sum, cat) => sum + cat.recommended, 0),
          totalSimulated: budgetCategories.reduce((sum, cat) => sum + cat.current, 0),
          totalSavings: budgetCategories.reduce((sum, cat) => sum + cat.difference, 0),
          salary,
          location: locationMode === 'international' ? `${selectedCity}, ${selectedCountry}` : locationProfile,
          templateType: selectedTemplate,
        },
      };

      const res = await fetch(`${API_URL}/api/simulations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          ...simulationData,
        }),
      });

      if (res.ok) {
        showToast(settings.language === 'en' ? '✅ Simulation saved!' : '✅ Simulation sauvegardée!', 'success');
        setShowSaveSimulationModal(false);
        setSimulationName('');
      } else {
        const data = await res.json();
        showToast(data.error || (settings.language === 'en' ? 'Failed to save simulation' : 'Erreur lors de la sauvegarde'), 'error');
      }
    } catch (error) {
      console.error('Erreur sauvegarde simulation:', error);
      showToast(settings.language === 'en' ? 'Failed to save simulation' : 'Erreur lors de la sauvegarde', 'error');
    } finally {
      setIsSavingSimulation(false);
    }
  };

  // Save scenario
  const handleSaveScenario = async () => {
    if (!scenarioName.trim()) {
      showToast('Please enter a scenario name', 'error');
      return;
    }
    try {
      setIsSaving(true);
      const res = await fetch(`${API_URL}/api/simulator/scenarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          name: scenarioName,
          description: scenarioDescription || null,
          baseSalary: salary,
          location: locationProfile,
          templateType: selectedTemplate,
          budgetChanges: whatIfChanges,
          durationMonths: simulationDuration,
          projectedSavings: simulationResult?.projectedSavings || null,
          projectedWealth: simulationResult?.projectedWealth || null,
        }),
      });
      if (res.ok) {
        showToast(t.common.success, 'success');
        setShowSaveModal(false);
        setScenarioName('');
        setScenarioDescription('');
        fetchSavedScenarios();
      } else {
        const data = await res.json();
        showToast(data.error || t.errors.saveFailed, 'error');
      }
    } catch {
      showToast(t.errors.saveFailed, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Delete scenario
  const handleDeleteScenario = async (scenarioId: string) => {
    if (!confirm(t.common.delete + '?')) return;
    try {
      const res = await fetch(`${API_URL}/api/simulator/scenarios/${scenarioId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showToast(t.common.success, 'success');
        fetchSavedScenarios();
      } else {
        showToast(t.errors.generic, 'error');
      }
    } catch {
      showToast(t.errors.generic, 'error');
    }
  };

  // Load scenario
  const handleLoadScenario = (scenario: SavedScenario) => {
    setSalary(scenario.baseSalary);
    // Map old location values to new profiles
    const locationMapping: Record<string, CostOfLivingProfileId> = {
      paris: 'paris_idf',
      province: 'grande_ville',
      other: 'ville_moyenne',
    };
    const newProfile = locationMapping[scenario.location] || (scenario.location as CostOfLivingProfileId);
    setLocationProfile(newProfile);
    if (scenario.templateType) {
      setSelectedTemplate(scenario.templateType as TemplateType);
    }
    setWhatIfChanges(scenario.budgetChanges);
    setSimulationDuration(scenario.durationMonths);
    setActiveMode('whatif');
    showToast(`Scenario "${scenario.name}" loaded`, 'success');
  };

  // Update what-if change
  const handleWhatIfChange = (category: string, value: number) => {
    setWhatIfChanges((prev) => ({
      ...prev,
      [category]: value,
    }));
  };

  // Get difference status
  const getDifferenceStatus = (diff: number): { color: string; label: string } => {
    if (diff > 50) return { color: 'text-red-600', label: t.simulator.aboveAverage };
    if (diff < -50) return { color: 'text-green-600', label: t.simulator.belowAverage };
    return { color: 'text-gray-600', label: t.simulator.atAverage };
  };

  // Compute A/B comparison results with international support
  const scenarioABudgets = computeBudgets(
    scenarioA.salary,
    scenarioA.locationProfile,
    scenarioA.templateType,
    scenarioA.locationMode,
    scenarioA.country,
    scenarioA.city
  );
  const scenarioBBudgets = computeBudgets(
    scenarioB.salary,
    scenarioB.locationProfile,
    scenarioB.templateType,
    scenarioB.locationMode,
    scenarioB.country,
    scenarioB.city
  );
  const scenarioATotalRecommended = scenarioABudgets.reduce((sum, cat) => sum + cat.recommended, 0);
  const scenarioBTotalRecommended = scenarioBBudgets.reduce((sum, cat) => sum + cat.recommended, 0);

  // Helper to get location label for a scenario
  const getScenarioLocationLabel = (scenario: ComparisonScenario): string => {
    if (scenario.locationMode === 'international') {
      const country = getCountry(scenario.country);
      const city = getCity(scenario.country, scenario.city);
      return `${city?.name || scenario.city}, ${country.flag}`;
    }
    return getCostOfLivingProfile(scenario.locationProfile).label;
  };

  return (
    <AppLayout>
      <div className="min-h-screen bg-background p-4 sm:p-6">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-foreground mb-2">{t.simulator.title}</h1>
            <p className="text-base text-muted-foreground">{t.simulator.subtitle}</p>
          </div>

          {/* Mode Tabs */}
          <div className="bg-card rounded-xl border border-border p-1.5 mb-8">
            <div className="flex gap-1.5 flex-wrap">
              {(['budget', 'whatif', 'comparator', 'compare-scenarios'] as SimulatorMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setActiveMode(mode)}
                  className={`flex-1 min-w-[120px] py-3.5 px-5 rounded-lg text-base font-medium transition-colors ${
                    activeMode === mode
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                >
                  {mode === 'budget' && '📊 ' + t.simulator.modeBudget}
                  {mode === 'whatif' && '🔮 ' + t.simulator.modeWhatIf}
                  {mode === 'comparator' && '📈 ' + t.simulator.modeComparator}
                  {mode === 'compare-scenarios' && '⚖️ Comparer'}
                </button>
              ))}
            </div>
          </div>

          {/* Loading */}
          {isLoading && (
            <div className="flex justify-center py-12">
              <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full" />
            </div>
          )}

          {!isLoading && (
            <>
              {/* ==================== BUDGET BY SALARY MODE ==================== */}
              {activeMode === 'budget' && (
                <div className="space-y-6">
                  {/* Salary & Location */}
                  <div className="bg-card rounded-xl p-6 border border-border shadow-sm">
                    <h2 className="text-xl font-semibold text-foreground mb-6">
                      {t.simulator.monthlySalary}
                    </h2>

                    {/* Salary Slider */}
                    <div className="mb-6">
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-sm font-medium text-muted-foreground">1 000 €</span>
                        <span className="text-4xl font-bold text-blue-600 dark:text-blue-400">
                          {formatAmount(salary, false)}
                        </span>
                        <span className="text-sm font-medium text-muted-foreground">10 000 €</span>
                      </div>
                      <input
                        type="range"
                        min="1000"
                        max="10000"
                        step="100"
                        value={salary}
                        onChange={(e) => setSalary(Number(e.target.value))}
                        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                      />
                    </div>

                    {/* Location Selector */}
                    <div>
                      <label className="block text-base font-medium text-foreground mb-3">
                        Localisation
                      </label>
                      <LocationSelector
                        country={selectedCountry}
                        city={selectedCity}
                        onChange={(country, city) => {
                          setSelectedCountry(country);
                          setSelectedCity(city);
                          setLocationMode('international');
                        }}
                        language={settings.language === 'en' ? 'en' : 'fr'}
                      />
                    </div>
                  </div>

                  {/* Templates */}
                  <div className="bg-card rounded-xl p-6 border border-border shadow-sm">
                    <h2 className="text-xl font-semibold text-foreground mb-6">
                      {t.simulator.recommendedBudget}
                    </h2>

                    <div className="grid md:grid-cols-3 gap-4 mb-6">
                      {(['conservative', 'balanced', 'ambitious'] as TemplateType[]).map((type) => (
                        <button
                          key={type}
                          onClick={() => setSelectedTemplate(type)}
                          className={`p-5 rounded-xl border text-left transition-all ${
                            selectedTemplate === type
                              ? 'border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-950/50 ring-2 ring-blue-200 dark:ring-blue-800 shadow-md'
                              : 'border-border bg-card hover:border-primary/50 hover:bg-accent'
                          }`}
                        >
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-xl">
                              {type === 'conservative' && '🛡️'}
                              {type === 'balanced' && '⚖️'}
                              {type === 'ambitious' && '🚀'}
                            </span>
                            <span className={`font-semibold ${
                              selectedTemplate === type
                                ? 'text-blue-700 dark:text-blue-300'
                                : 'text-foreground'
                            }`}>
                              {getTemplateLabel(type)}
                            </span>
                          </div>
                          <p className={`text-sm ${
                            selectedTemplate === type
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-muted-foreground'
                          }`}>
                            {getTemplateDescription(type)}
                          </p>
                        </button>
                      ))}
                    </div>

                    {/* Budget Comparison Table */}
                    {isLoadingTemplates ? (
                      <div className="flex justify-center py-8">
                        <div className="animate-spin h-6 w-6 border-3 border-blue-600 border-t-transparent rounded-full" />
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b border-border">
                              <th className="text-left text-sm font-semibold text-muted-foreground pb-3">
                                Catégorie
                              </th>
                              <th className="text-right text-sm font-semibold text-muted-foreground pb-3">
                                {t.simulator.recommendedBudget}
                              </th>
                              <th className="text-right text-sm font-semibold text-muted-foreground pb-3">
                                {t.simulator.yourBudget}
                              </th>
                              <th className="text-right text-sm font-semibold text-muted-foreground pb-3">
                                {t.simulator.difference}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {budgetCategories.map((cat) => {
                              const alertSeverity = getCategoryAlertSeverity(cat.category);
                              return (
                                <tr
                                  key={cat.category}
                                  className="border-b border-border hover:bg-accent cursor-pointer transition-colors"
                                  onClick={() => handleCategoryClick(cat.category)}
                                >
                                  <td className="py-4">
                                    <div className="flex items-center gap-3">
                                      <span className="text-xl">
                                        {CATEGORY_ICONS[cat.category.toLowerCase()] || '📦'}
                                      </span>
                                      <span className="text-base font-medium text-foreground">
                                        {getCategoryLabel(cat.category)}
                                      </span>
                                      {/* Alert badge */}
                                      {alertSeverity && (
                                        <span
                                          className={`ml-2 px-2 py-0.5 text-xs font-semibold rounded-full ${
                                            alertSeverity === 'critical'
                                              ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
                                              : 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
                                          }`}
                                        >
                                          {alertSeverity === 'critical' ? '🚨' : '⚠️'}
                                        </span>
                                      )}
                                      <svg className="w-5 h-5 text-muted-foreground ml-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                      </svg>
                                    </div>
                                  </td>
                                  <td className="py-4 text-right">
                                    <span className="text-base font-semibold text-muted-foreground">
                                      {formatAmount(cat.recommended, false)}
                                    </span>
                                  </td>
                                  <td className="py-4 text-right">
                                    <span className="text-lg font-bold text-foreground">
                                      {formatAmount(cat.current, false)}
                                    </span>
                                  </td>
                                  <td
                                    className={`py-4 text-right text-base font-semibold ${
                                      cat.difference > 0
                                        ? 'text-red-600 dark:text-red-400'
                                        : cat.difference < 0
                                        ? 'text-green-600 dark:text-green-400'
                                        : 'text-muted-foreground'
                                    }`}
                                  >
                                    {cat.difference > 0 ? '+' : ''}
                                    {formatAmount(cat.difference, false)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Hint about clicking categories */}
                    <p className="text-sm text-muted-foreground mt-4 text-center">
                      💡 {settings.language === 'en'
                        ? 'Click on a category to see tips and the 50/30/20 rule'
                        : 'Cliquez sur une catégorie pour voir des conseils et la règle 50/30/20'}
                    </p>

                    {/* Action Buttons */}
                    <div className="mt-6 flex flex-col sm:flex-row gap-3">
                      <button
                        onClick={() => {
                          // Préparer les données de simulation
                          const simData = budgetCategories.length > 0 ? {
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

                          // Sauvegarder dans le context
                          if (simData) {
                            setSimulationData(simData);
                          }

                          // Rediriger vers le Chat avec query params
                          const question = settings.language === 'en'
                            ? 'Analyze my budget simulation and give me personalized advice.'
                            : 'Analyse ma simulation budget et donne-moi des conseils personnalisés.';
                          
                          router.push(`/?source=simulator&question=${encodeURIComponent(question)}`);
                        }}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-medium rounded-xl hover:from-indigo-600 hover:to-purple-700 transition-all shadow-lg"
                      >
                        <span className="text-lg">🤖</span>
                        {settings.language === 'en' ? 'Chat with AI Coach' : 'Discuter avec l\'IA'}
                      </button>
                      
                      <button
                        onClick={() => setShowSaveSimulationModal(true)}
                        disabled={budgetCategories.length === 0}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-secondary text-secondary-foreground font-medium rounded-xl hover:bg-accent hover:text-accent-foreground transition-all border border-border disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <span className="text-lg">💾</span>
                        {settings.language === 'en' ? 'Save this simulation' : 'Sauvegarder cette simulation'}
                      </button>
                    </div>

                    {/* Apply Template Button */}
                    <div className="mt-4 flex justify-end">
                      <button
                        onClick={handleApplyTemplate}
                        className="px-6 py-3 bg-blue-600 dark:bg-blue-500 text-white font-medium rounded-xl hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
                      >
                        {t.simulator.applyTemplate}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== WHAT-IF MODE ==================== */}
              {activeMode === 'whatif' && (
                <div className="space-y-6">
                  {/* Quick Scenarios */}
                  <div className="bg-card rounded-xl p-6 border border-border shadow-sm">
                    <h2 className="text-xl font-semibold text-foreground mb-6">
                      {t.simulator.quickScenarios}
                    </h2>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {quickScenarios.map((scenario) => (
                        <button
                          key={scenario.id}
                          onClick={() => handleApplyQuickScenario(scenario)}
                          className="p-4 rounded-xl border border-border text-left hover:border-blue-300 hover:bg-accent transition-all"
                        >
                          <span className="text-xl mr-2">{scenario.icon}</span>
                          <span className="text-base font-medium text-foreground">{scenario.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Manual Simulation */}
                  <div className="bg-card rounded-xl p-6 border border-border shadow-sm">
                    <h2 className="text-xl font-semibold text-foreground mb-6">
                      {t.simulator.simulateScenario}
                    </h2>

                    {/* Category Adjustments */}
                    <div className="grid md:grid-cols-2 gap-4 mb-6">
                      {Object.keys(BUDGET_TEMPLATES.balanced).map((category) => (
                        <div key={category} className="flex items-center gap-3">
                          <span className="text-xl">{CATEGORY_ICONS[category] || '📦'}</span>
                          <span className="text-base font-medium text-foreground flex-1">
                            {getCategoryLabel(category)}
                          </span>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              value={whatIfChanges[category] || ''}
                              onChange={(e) =>
                                handleWhatIfChange(category, Number(e.target.value))
                              }
                              placeholder="0"
                              className="w-24 px-3 py-2 border border-input rounded-lg text-base font-medium text-foreground bg-background text-right focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                            <span className="text-sm text-muted-foreground">€</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Duration */}
                    <div className="mb-6">
                      <label className="block text-base font-medium text-foreground mb-3">
                        {t.simulator.simulationDuration}
                      </label>
                      <div className="flex gap-2">
                        {[6, 12, 24, 36].map((months) => (
                          <button
                            key={months}
                            onClick={() => setSimulationDuration(months)}
                            className={`px-5 py-2.5 rounded-lg text-base font-medium transition-colors ${
                              simulationDuration === months
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'bg-secondary text-secondary-foreground hover:bg-accent hover:text-accent-foreground'
                            }`}
                          >
                            {months} {t.simulator.months}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Simulate Button */}
                    <button
                      onClick={handleSimulate}
                      disabled={isSimulating}
                      className="w-full py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                      {isSimulating ? t.common.loading : '🔮 ' + t.simulator.simulateScenario}
                    </button>
                  </div>

                  {/* Simulation Results */}
                  {simulationResult && (
                    <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 rounded-xl p-6 border border-blue-200 dark:border-blue-800 shadow-sm">
                      <h2 className="text-xl font-semibold text-foreground mb-6">
                        {t.simulator.projection}
                      </h2>

                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                        <div className="bg-card rounded-xl p-5 border border-border shadow-sm">
                          <p className="text-sm font-medium text-muted-foreground mb-2">{t.simulator.monthlyImpact}</p>
                          <p
                            className={`text-2xl font-bold ${
                              simulationResult.monthlyImpact >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {simulationResult.monthlyImpact >= 0 ? '+' : ''}
                            {formatAmount(simulationResult.monthlyImpact, false)}
                          </p>
                        </div>
                        <div className="bg-card rounded-xl p-5 border border-border shadow-sm">
                          <p className="text-sm font-medium text-muted-foreground mb-2">{t.simulator.yearlyImpact}</p>
                          <p
                            className={`text-2xl font-bold ${
                              simulationResult.yearlyImpact >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {simulationResult.yearlyImpact >= 0 ? '+' : ''}
                            {formatAmount(simulationResult.yearlyImpact, false)}
                          </p>
                        </div>
                        <div className="bg-card rounded-xl p-5 border border-border shadow-sm">
                          <p className="text-sm font-medium text-muted-foreground mb-2">{t.simulator.savingsWillBe}</p>
                          <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                            {formatAmount(simulationResult.projectedSavings, false)}
                          </p>
                        </div>
                        <div className="bg-card rounded-xl p-5 border border-border shadow-sm">
                          <p className="text-sm font-medium text-muted-foreground mb-2">{t.simulator.inOneYear}</p>
                          <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                            {formatAmount(simulationResult.projectedWealth, false)}
                          </p>
                        </div>
                      </div>

                      {/* Goal Impacts */}
                      {simulationResult.goalImpacts && simulationResult.goalImpacts.length > 0 && (
                        <div className="mb-6">
                          <h3 className="text-base font-semibold text-foreground mb-4">
                            {t.simulator.goalImpact}
                          </h3>
                          <div className="space-y-2">
                            {simulationResult.goalImpacts.map((impact) => (
                              <div
                                key={impact.goalId}
                                className="flex items-center justify-between bg-card rounded-lg p-4 border border-border"
                              >
                                <span className="text-base font-medium text-foreground">{impact.goalTitle}</span>
                                {impact.monthsSaved > 0 ? (
                                  <span className="text-sm font-medium text-green-600">
                                    🎯 {impact.monthsSaved} {t.simulator.months}{' '}
                                    {t.simulator.reachedEarlier}
                                  </span>
                                ) : (
                                  <span className="text-sm font-medium text-red-600">
                                    +{Math.abs(impact.monthsSaved)} {t.simulator.months}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Save Scenario Button */}
                      <button
                        onClick={() => setShowSaveModal(true)}
                        className="w-full py-3 bg-white text-blue-600 font-medium rounded-xl border border-blue-200 hover:bg-blue-50 transition-colors"
                      >
                        💾 {t.simulator.saveScenario}
                      </button>
                    </div>
                  )}

                  {/* Saved Scenarios */}
                  <div className="bg-white rounded-xl p-5 border border-gray-200">
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">
                      {t.simulator.savedScenarios}
                    </h2>

                    {savedScenarios.length === 0 ? (
                      <p className="text-center text-gray-400 py-8">{t.simulator.noScenarios}</p>
                    ) : (
                      <div className="space-y-3">
                        {savedScenarios.map((scenario) => (
                          <div
                            key={scenario.id}
                            className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100"
                          >
                            <div>
                              <h3 className="font-medium text-gray-900">{scenario.name}</h3>
                              {scenario.description && (
                                <p className="text-sm text-gray-500">{scenario.description}</p>
                              )}
                              <p className="text-xs text-gray-400 mt-1">
                                {new Date(scenario.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <button
                                onClick={() => handleLoadScenario(scenario)}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="Charger"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                </svg>
                              </button>
                              <button
                                onClick={() => handleDeleteScenario(scenario.id)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Supprimer"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ==================== COMPARATOR MODE ==================== */}
              {activeMode === 'comparator' && (
                <div className="space-y-6">
                  {/* Salary & Location for comparison */}
                  <div className="bg-white rounded-xl p-5 border border-gray-200">
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">
                      {t.simulator.salaryBracket}
                    </h2>
                    <div className="flex justify-between mb-2">
                      <span className="text-sm text-gray-500">1 000 €</span>
                      <span className="text-2xl font-bold text-blue-600">
                        {formatAmount(salary, false)}
                      </span>
                      <span className="text-sm text-gray-500">10 000 €</span>
                    </div>
                    <input
                      type="range"
                      min="1000"
                      max="10000"
                      step="100"
                      value={salary}
                      onChange={(e) => setSalary(Number(e.target.value))}
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />

                    {/* Location Profile for averages */}
                    <div className="mt-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Zone de résidence
                      </label>
                      <select
                        value={locationProfile}
                        onChange={(e) => setLocationProfile(e.target.value as CostOfLivingProfileId)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900"
                      >
                        {locationProfiles.map((profile) => (
                          <option key={profile.id} value={profile.id}>
                            {profile.label} ({getCostDifferenceLabel(profile.id)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* National Averages Comparison */}
                  <div className="bg-white rounded-xl p-5 border border-gray-200">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-lg font-semibold text-gray-900">
                        {t.simulator.nationalAverages}
                      </h2>
                      <span className="text-xs text-gray-400">{t.simulator.sourceInsee}</span>
                    </div>

                    {isLoadingAverages ? (
                      <div className="flex justify-center py-8">
                        <div className="animate-spin h-6 w-6 border-3 border-blue-600 border-t-transparent rounded-full" />
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {nationalAverages.map((item) => {
                          const status = getDifferenceStatus(item.difference);
                          return (
                            <div key={item.category} className="space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="text-xl">
                                    {CATEGORY_ICONS[item.category.toLowerCase()] || '📦'}
                                  </span>
                                  <span className="text-sm font-medium text-gray-700">
                                    {getCategoryLabel(item.category)}
                                  </span>
                                </div>
                                <span className={`text-sm font-medium ${status.color}`}>
                                  {status.label}
                                </span>
                              </div>

                              {/* Comparison Bar */}
                              <div className="relative h-8 bg-gray-100 rounded-lg overflow-hidden">
                                <div
                                  className="absolute top-0 bottom-0 w-0.5 bg-blue-600 z-10"
                                  style={{
                                    left: `${Math.min(
                                      (item.average / Math.max(item.average, item.userAmount, 1)) * 100,
                                      100
                                    )}%`,
                                  }}
                                />
                                <div
                                  className={`absolute top-1 bottom-1 rounded ${
                                    item.difference > 0 ? 'bg-red-400' : 'bg-green-400'
                                  }`}
                                  style={{
                                    width: `${Math.min(
                                      (item.userAmount / Math.max(item.average, item.userAmount, 1)) * 100,
                                      100
                                    )}%`,
                                  }}
                                />
                              </div>

                              {/* Values */}
                              <div className="flex justify-between text-xs text-gray-500">
                                <span>
                                  {t.simulator.yourBudget}: {formatAmount(item.userAmount, false)}
                                </span>
                                <span>
                                  {t.simulator.vsNationalAvg}: {formatAmount(item.average, false)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Summary Card */}
                  <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl p-5 border border-indigo-200">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">
                      📊 {t.simulator.vsNationalAvg}
                    </h3>
                    <div className="grid sm:grid-cols-3 gap-4">
                      <div className="bg-white rounded-xl p-4">
                        <p className="text-xs text-gray-500 mb-1">{t.simulator.belowAverage}</p>
                        <p className="text-2xl font-bold text-green-600">
                          {nationalAverages.filter((n) => n.difference < -50).length}
                        </p>
                        <p className="text-xs text-gray-400">catégories</p>
                      </div>
                      <div className="bg-white rounded-xl p-4">
                        <p className="text-xs text-gray-500 mb-1">{t.simulator.atAverage}</p>
                        <p className="text-2xl font-bold text-gray-600">
                          {nationalAverages.filter((n) => n.difference >= -50 && n.difference <= 50).length}
                        </p>
                        <p className="text-xs text-gray-400">catégories</p>
                      </div>
                      <div className="bg-white rounded-xl p-4">
                        <p className="text-xs text-gray-500 mb-1">{t.simulator.aboveAverage}</p>
                        <p className="text-2xl font-bold text-red-600">
                          {nationalAverages.filter((n) => n.difference > 50).length}
                        </p>
                        <p className="text-xs text-gray-400">catégories</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== A/B SCENARIO COMPARISON MODE ==================== */}
              {activeMode === 'compare-scenarios' && (
                <div className="space-y-6">
                  {/* Scenario Tabs */}
                  <div className="bg-white rounded-xl border border-gray-200 p-1">
                    <div className="flex gap-1">
                      {(['A', 'B'] as const).map((tab) => (
                        <button
                          key={tab}
                          onClick={() => setActiveScenarioTab(tab)}
                          className={`flex-1 py-3 px-4 rounded-lg text-sm font-medium transition-colors ${
                            activeScenarioTab === tab
                              ? tab === 'A' ? 'bg-blue-600 text-white' : 'bg-purple-600 text-white'
                              : 'text-gray-600 hover:bg-gray-100'
                          }`}
                        >
                          Scénario {tab}: {tab === 'A' ? scenarioA.name : scenarioB.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Scenario Editor */}
                  <div className={`bg-white rounded-xl p-5 border-2 ${
                    activeScenarioTab === 'A' ? 'border-blue-300' : 'border-purple-300'
                  }`}>
                    <div className="flex items-center gap-3 mb-4">
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${
                        activeScenarioTab === 'A' ? 'bg-blue-600' : 'bg-purple-600'
                      }`}>
                        {activeScenarioTab}
                      </span>
                      <input
                        type="text"
                        value={activeScenarioTab === 'A' ? scenarioA.name : scenarioB.name}
                        onChange={(e) => {
                          if (activeScenarioTab === 'A') {
                            setScenarioA({ ...scenarioA, name: e.target.value });
                          } else {
                            setScenarioB({ ...scenarioB, name: e.target.value });
                          }
                        }}
                        className="text-lg font-semibold text-gray-900 border-b border-transparent hover:border-gray-300 focus:border-blue-500 focus:outline-none bg-transparent"
                      />
                    </div>

                    {/* Salary */}
                    <div className="mb-6">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Salaire mensuel net
                      </label>
                      <div className="flex items-center gap-4">
                        <input
                          type="range"
                          min="1000"
                          max="10000"
                          step="100"
                          value={activeScenarioTab === 'A' ? scenarioA.salary : scenarioB.salary}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (activeScenarioTab === 'A') {
                              setScenarioA({ ...scenarioA, salary: val });
                            } else {
                              setScenarioB({ ...scenarioB, salary: val });
                            }
                          }}
                          className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                        />
                        <span className="text-xl font-bold text-gray-900 min-w-[100px] text-right">
                          {formatAmount(activeScenarioTab === 'A' ? scenarioA.salary : scenarioB.salary, false)}
                        </span>
                      </div>
                    </div>

                    {/* Location Selector */}
                    <div className="mb-6">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Localisation
                      </label>
                      <LocationSelector
                        country={activeScenarioTab === 'A' ? scenarioA.country : scenarioB.country}
                        city={activeScenarioTab === 'A' ? scenarioA.city : scenarioB.city}
                        onChange={(country, city) => {
                          if (activeScenarioTab === 'A') {
                            setScenarioA({ ...scenarioA, country, city, locationMode: 'international' });
                          } else {
                            setScenarioB({ ...scenarioB, country, city, locationMode: 'international' });
                          }
                        }}
                        language={settings.language === 'en' ? 'en' : 'fr'}
                        accentColor={activeScenarioTab === 'A' ? 'blue' : 'purple'}
                      />
                    </div>

                    {/* Template */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Style de budget
                      </label>
                      <div className="grid grid-cols-3 gap-3">
                        {(['conservative', 'balanced', 'ambitious'] as TemplateType[]).map((type) => {
                          const currentValue = activeScenarioTab === 'A' ? scenarioA.templateType : scenarioB.templateType;
                          return (
                            <button
                              key={type}
                              onClick={() => {
                                if (activeScenarioTab === 'A') {
                                  setScenarioA({ ...scenarioA, templateType: type });
                                } else {
                                  setScenarioB({ ...scenarioB, templateType: type });
                                }
                              }}
                              className={`py-3 px-4 rounded-xl border text-sm font-medium transition-all ${
                                currentValue === type
                                  ? activeScenarioTab === 'A'
                                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                                    : 'border-purple-500 bg-purple-50 text-purple-700'
                                  : 'border-gray-200 text-gray-600 hover:border-gray-300'
                              }`}
                            >
                              {type === 'conservative' && '🛡️ '}
                              {type === 'balanced' && '⚖️ '}
                              {type === 'ambitious' && '🚀 '}
                              {getTemplateLabel(type)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Comparison Results */}
                  <div className="bg-gradient-to-br from-blue-50 via-white to-purple-50 rounded-xl p-5 border border-gray-200">
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">
                      Comparaison des scénarios
                    </h2>

                    {/* Summary Cards */}
                    <div className="grid md:grid-cols-2 gap-4 mb-6">
                      <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center font-bold">A</span>
                          <span className="font-medium text-gray-900">{scenarioA.name}</span>
                        </div>
                        <p className="text-sm text-gray-600">
                          {formatAmount(scenarioA.salary, false)}/mois - {getScenarioLocationLabel(scenarioA)}
                        </p>
                        <p className="text-lg font-bold text-blue-600 mt-2">
                          Budget total: {formatAmount(scenarioATotalRecommended, false)}
                        </p>
                      </div>
                      <div className="bg-purple-50 rounded-xl p-4 border border-purple-200">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs flex items-center justify-center font-bold">B</span>
                          <span className="font-medium text-gray-900">{scenarioB.name}</span>
                        </div>
                        <p className="text-sm text-gray-600">
                          {formatAmount(scenarioB.salary, false)}/mois - {getScenarioLocationLabel(scenarioB)}
                        </p>
                        <p className="text-lg font-bold text-purple-600 mt-2">
                          Budget total: {formatAmount(scenarioBTotalRecommended, false)}
                        </p>
                      </div>
                    </div>

                    {/* Difference highlight */}
                    <div className={`text-center py-4 px-6 rounded-xl mb-6 ${
                      scenarioBTotalRecommended < scenarioATotalRecommended
                        ? 'bg-green-50 border border-green-200'
                        : scenarioBTotalRecommended > scenarioATotalRecommended
                        ? 'bg-red-50 border border-red-200'
                        : 'bg-gray-50 border border-gray-200'
                    }`}>
                      <p className="text-sm text-gray-600 mb-1">Différence de budget mensuel</p>
                      <p className={`text-2xl font-bold ${
                        scenarioBTotalRecommended < scenarioATotalRecommended
                          ? 'text-green-600'
                          : scenarioBTotalRecommended > scenarioATotalRecommended
                          ? 'text-red-600'
                          : 'text-gray-600'
                      }`}>
                        {scenarioBTotalRecommended - scenarioATotalRecommended >= 0 ? '+' : ''}
                        {formatAmount(scenarioBTotalRecommended - scenarioATotalRecommended, false)}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        Scénario B vs Scénario A
                      </p>
                    </div>

                    {/* Category by category comparison */}
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-gray-200">
                            <th className="text-left text-xs font-medium text-gray-500 pb-3">Catégorie</th>
                            <th className="text-right text-xs font-medium text-blue-600 pb-3">Scénario A</th>
                            <th className="text-right text-xs font-medium text-purple-600 pb-3">Scénario B</th>
                            <th className="text-right text-xs font-medium text-gray-500 pb-3">Différence</th>
                          </tr>
                        </thead>
                        <tbody>
                          {scenarioABudgets.map((catA, idx) => {
                            const catB = scenarioBBudgets[idx];
                            const diff = catB.recommended - catA.recommended;
                            return (
                              <tr key={catA.category} className="border-b border-gray-50">
                                <td className="py-3">
                                  <span className="text-lg mr-2">
                                    {CATEGORY_ICONS[catA.category.toLowerCase()] || '📦'}
                                  </span>
                                  <span className="text-sm text-gray-900">
                                    {getCategoryLabel(catA.category)}
                                  </span>
                                </td>
                                <td className="py-3 text-right text-sm font-medium text-blue-600">
                                  {formatAmount(catA.recommended, false)}
                                </td>
                                <td className="py-3 text-right text-sm font-medium text-purple-600">
                                  {formatAmount(catB.recommended, false)}
                                </td>
                                <td className={`py-3 text-right text-sm font-medium ${
                                  diff > 0 ? 'text-red-500' : diff < 0 ? 'text-green-500' : 'text-gray-400'
                                }`}>
                                  {diff > 0 ? '+' : ''}{formatAmount(diff, false)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Save Budget Simulation Modal */}
      {showSaveSimulationModal && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-2xl w-full max-w-md p-6 border border-border shadow-2xl">
            <h2 className="text-xl font-bold text-foreground mb-4">
              {settings.language === 'en' ? 'Save Budget Simulation' : 'Sauvegarder cette simulation'}
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  {settings.language === 'en' ? 'Simulation name' : 'Nom de la simulation'}
                </label>
                <input
                  type="text"
                  value={simulationName}
                  onChange={(e) => setSimulationName(e.target.value)}
                  placeholder={settings.language === 'en' ? 'Ex: Tight budget - Reduced restaurants' : 'Ex: Budget serré - Restauration réduite'}
                  className="w-full px-4 py-3 border border-input rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-transparent text-foreground bg-background placeholder:text-muted-foreground"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && simulationName.trim()) {
                      handleSaveBudgetSimulation();
                    }
                  }}
                  autoFocus
                />
              </div>

              {/* Preview des économies */}
              {budgetCategories.length > 0 && (
                <div className="p-3 bg-secondary rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">
                    {settings.language === 'en' ? 'Total savings:' : 'Économies totales:'}
                  </p>
                  <p className={`text-lg font-semibold ${
                    budgetCategories.reduce((sum, cat) => sum + cat.difference, 0) < 0
                      ? 'text-green-600 dark:text-green-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}>
                    {budgetCategories.reduce((sum, cat) => sum + cat.difference, 0) < 0 ? '+' : ''}
                    {formatAmount(Math.abs(budgetCategories.reduce((sum, cat) => sum + cat.difference, 0)), false)}
                  </p>
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowSaveSimulationModal(false);
                  setSimulationName('');
                }}
                className="flex-1 py-2 text-foreground bg-secondary rounded-lg hover:bg-accent transition-colors"
              >
                {settings.language === 'en' ? 'Cancel' : 'Annuler'}
              </button>
              <button
                onClick={handleSaveBudgetSimulation}
                disabled={isSavingSimulation || !simulationName.trim()}
                className="flex-1 py-2 text-white bg-blue-600 dark:bg-blue-500 rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSavingSimulation
                  ? (settings.language === 'en' ? 'Saving...' : 'Sauvegarde...')
                  : (settings.language === 'en' ? 'Save' : 'Sauvegarder')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save Scenario Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">{t.simulator.saveScenario}</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  {t.simulator.scenarioName}
                </label>
                <input
                  type="text"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  placeholder="Ex: Budget été 2026"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description (optionnel)
                </label>
                <textarea
                  value={scenarioDescription}
                  onChange={(e) => setScenarioDescription(e.target.value)}
                  rows={2}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 resize-none"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowSaveModal(false);
                  setScenarioName('');
                  setScenarioDescription('');
                }}
                className="flex-1 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleSaveScenario}
                disabled={isSaving}
                className="flex-1 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {isSaving ? t.common.saving : t.common.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && <Toast message={toast.message} type={toast.type} onClose={hideToast} />}

      {/* Simulation Chat Panel */}
      <SimulationChatPanel
        simulationSummary={simulationSummary}
        nudges={budgetNudges}
        budgetCategories={budgetCategories}
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        userId={userId}
        language={settings.language === 'en' ? 'en' : 'fr'}
      />

      {/* Category Insight Drawer */}
      <CategoryInsightDrawer
        categoryId={selectedCategoryForInsight}
        isOpen={isInsightDrawerOpen}
        onClose={() => {
          setIsInsightDrawerOpen(false);
          setSelectedCategoryForInsight(null);
        }}
        currentAmount={selectedCategoryData?.current || 0}
        recommendedAmount={selectedCategoryData?.recommended || 0}
        income={salary}
        language={settings.language === 'en' ? 'en' : 'fr'}
        formatAmount={formatAmount}
      />
    </AppLayout>
  );
}
