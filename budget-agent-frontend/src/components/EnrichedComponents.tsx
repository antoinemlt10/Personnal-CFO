'use client';

// ============ MoneyChip ============
// Affiche un montant avec un style visuel distinctif

interface MoneyChipProps {
  amount: number;
  currency?: string;
  type?: 'income' | 'expense' | 'neutral';
  size?: 'sm' | 'md' | 'lg';
  showSign?: boolean;
}

export function MoneyChip({
  amount,
  currency = '€',
  type = 'neutral',
  size = 'md',
  showSign = false,
}: MoneyChipProps) {
  const isPositive = amount >= 0;
  const autoType = type === 'neutral' ? (isPositive ? 'income' : 'expense') : type;

  const typeStyles = {
    income: 'bg-green-100 text-green-700 border-green-200',
    expense: 'bg-red-100 text-red-700 border-red-200',
    neutral: 'bg-gray-100 text-gray-700 border-gray-200',
  };

  const sizeStyles = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-2.5 py-1',
    lg: 'text-base px-3 py-1.5 font-semibold',
  };

  const formattedAmount = Math.abs(amount).toLocaleString('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  const sign = showSign ? (isPositive ? '+' : '-') : (type === 'expense' ? '-' : '');

  return (
    <span
      className={`
        inline-flex items-center gap-1 rounded-full border font-medium
        ${typeStyles[autoType]}
        ${sizeStyles[size]}
      `}
    >
      {sign}{formattedAmount} {currency}
    </span>
  );
}

// ============ ProgressBar ============
// Affiche une barre de progression avec couleurs dynamiques

interface ProgressBarProps {
  value: number;
  max: number;
  label?: string;
  showPercentage?: boolean;
  showValues?: boolean;
  currency?: string;
  size?: 'sm' | 'md' | 'lg';
  colorScheme?: 'auto' | 'blue' | 'green' | 'red' | 'amber';
}

export function ProgressBar({
  value,
  max,
  label,
  showPercentage = true,
  showValues = false,
  currency = '€',
  size = 'md',
  colorScheme = 'auto',
}: ProgressBarProps) {
  const percentage = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const isOverBudget = percentage > 100;
  const displayPercentage = Math.round(percentage);

  // Détermine la couleur automatiquement basée sur le pourcentage
  const getAutoColor = () => {
    if (percentage <= 50) return 'green';
    if (percentage <= 75) return 'blue';
    if (percentage <= 90) return 'amber';
    return 'red';
  };

  const color = colorScheme === 'auto' ? getAutoColor() : colorScheme;

  const colorStyles = {
    blue: { bar: 'bg-blue-500', bg: 'bg-blue-100', text: 'text-blue-700' },
    green: { bar: 'bg-green-500', bg: 'bg-green-100', text: 'text-green-700' },
    red: { bar: 'bg-red-500', bg: 'bg-red-100', text: 'text-red-700' },
    amber: { bar: 'bg-amber-500', bg: 'bg-amber-100', text: 'text-amber-700' },
  };

  const sizeStyles = {
    sm: { height: 'h-1.5', text: 'text-xs' },
    md: { height: 'h-2.5', text: 'text-sm' },
    lg: { height: 'h-4', text: 'text-base' },
  };

  const styles = colorStyles[color];
  const sizes = sizeStyles[size];

  return (
    <div className="w-full">
      {(label || showPercentage || showValues) && (
        <div className="flex items-center justify-between mb-1">
          {label && <span className={`font-medium text-gray-700 ${sizes.text}`}>{label}</span>}
          <div className="flex items-center gap-2">
            {showValues && (
              <span className={`text-gray-500 ${sizes.text}`}>
                {value.toLocaleString('fr-FR')} / {max.toLocaleString('fr-FR')} {currency}
              </span>
            )}
            {showPercentage && (
              <span className={`font-semibold ${styles.text} ${sizes.text}`}>
                {displayPercentage}%
                {isOverBudget && ' ⚠️'}
              </span>
            )}
          </div>
        </div>
      )}
      <div className={`w-full ${styles.bg} rounded-full ${sizes.height} overflow-hidden`}>
        <div
          className={`${styles.bar} ${sizes.height} rounded-full transition-all duration-500 ease-out`}
          style={{ width: `${Math.min(percentage, 100)}%` }}
        />
      </div>
    </div>
  );
}

// ============ CategoryBadge ============
// Affiche une catégorie avec icône et couleur

interface CategoryBadgeProps {
  category: string;
  amount?: number;
  currency?: string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

// Mapping des catégories vers des icônes et couleurs
const CATEGORY_CONFIG: Record<string, { icon: string; color: string; bgColor: string }> = {
  alimentation: { icon: '🍽️', color: 'text-orange-700', bgColor: 'bg-orange-100 border-orange-200' },
  restaurants: { icon: '🍕', color: 'text-red-700', bgColor: 'bg-red-100 border-red-200' },
  transport: { icon: '🚗', color: 'text-blue-700', bgColor: 'bg-blue-100 border-blue-200' },
  logement: { icon: '🏠', color: 'text-indigo-700', bgColor: 'bg-indigo-100 border-indigo-200' },
  loisirs: { icon: '🎮', color: 'text-purple-700', bgColor: 'bg-purple-100 border-purple-200' },
  shopping: { icon: '🛍️', color: 'text-pink-700', bgColor: 'bg-pink-100 border-pink-200' },
  santé: { icon: '💊', color: 'text-emerald-700', bgColor: 'bg-emerald-100 border-emerald-200' },
  éducation: { icon: '📚', color: 'text-cyan-700', bgColor: 'bg-cyan-100 border-cyan-200' },
  abonnements: { icon: '📺', color: 'text-violet-700', bgColor: 'bg-violet-100 border-violet-200' },
  épargne: { icon: '💰', color: 'text-green-700', bgColor: 'bg-green-100 border-green-200' },
  revenus: { icon: '💵', color: 'text-green-700', bgColor: 'bg-green-100 border-green-200' },
  salaire: { icon: '💼', color: 'text-green-700', bgColor: 'bg-green-100 border-green-200' },
  factures: { icon: '📄', color: 'text-gray-700', bgColor: 'bg-gray-100 border-gray-200' },
  autres: { icon: '📦', color: 'text-gray-700', bgColor: 'bg-gray-100 border-gray-200' },
};

export function CategoryBadge({
  category,
  amount,
  currency = '€',
  size = 'md',
  showIcon = true,
}: CategoryBadgeProps) {
  const categoryKey = category.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const config = CATEGORY_CONFIG[categoryKey] || CATEGORY_CONFIG.autres;

  const sizeStyles = {
    sm: 'text-xs px-2 py-0.5 gap-1',
    md: 'text-sm px-2.5 py-1 gap-1.5',
    lg: 'text-base px-3 py-1.5 gap-2',
  };

  const formattedCategory = category.charAt(0).toUpperCase() + category.slice(1);

  return (
    <span
      className={`
        inline-flex items-center rounded-full border font-medium
        ${config.bgColor} ${config.color}
        ${sizeStyles[size]}
      `}
    >
      {showIcon && <span>{config.icon}</span>}
      <span>{formattedCategory}</span>
      {amount !== undefined && (
        <span className="opacity-75">
          • {amount.toLocaleString('fr-FR')} {currency}
        </span>
      )}
    </span>
  );
}

// ============ StatCard ============
// Carte pour afficher une statistique clé

interface StatCardProps {
  label: string;
  value: number | string;
  currency?: string;
  change?: number;
  icon?: string;
  type?: 'default' | 'income' | 'expense' | 'neutral';
}

export function StatCard({
  label,
  value,
  currency,
  change,
  icon,
  type = 'default',
}: StatCardProps) {
  const typeStyles = {
    default: 'bg-white border-gray-200',
    income: 'bg-green-50 border-green-200',
    expense: 'bg-red-50 border-red-200',
    neutral: 'bg-blue-50 border-blue-200',
  };

  const formattedValue = typeof value === 'number'
    ? value.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
    : value;

  return (
    <div className={`rounded-xl border p-4 ${typeStyles[type]}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-gray-500">{label}</span>
        {icon && <span className="text-lg">{icon}</span>}
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-bold text-gray-900">{formattedValue}</span>
        {currency && <span className="text-gray-500">{currency}</span>}
      </div>
      {change !== undefined && (
        <div className={`text-xs mt-1 ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
          {change >= 0 ? '↑' : '↓'} {Math.abs(change)}% vs mois dernier
        </div>
      )}
    </div>
  );
}

// ============ TrendIndicator ============
// Indicateur de tendance (hausse/baisse)

interface TrendIndicatorProps {
  value: number;
  label?: string;
  invertColors?: boolean;
}

export function TrendIndicator({ value, label, invertColors = false }: TrendIndicatorProps) {
  const isPositive = value >= 0;
  const colorClass = invertColors
    ? (isPositive ? 'text-red-600 bg-red-100' : 'text-green-600 bg-green-100')
    : (isPositive ? 'text-green-600 bg-green-100' : 'text-red-600 bg-red-100');

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${colorClass}`}>
      {isPositive ? '↑' : '↓'} {Math.abs(value)}%
      {label && <span className="text-gray-500 ml-1">{label}</span>}
    </span>
  );
}
