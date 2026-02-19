/**
 * Formate un montant en euros
 * @param amount - Le montant à formater
 * @param showDecimals - Si true, affiche 2 décimales (ex: 2 053,82 €). Si false, arrondit à l'entier (ex: 950 €)
 * @returns Le montant formaté avec le symbole €
 */
export function formatAmount(amount: number, showDecimals = true): string {
  const options: Intl.NumberFormatOptions = {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  };

  const formatted = amount.toLocaleString('fr-FR', options);
  return `${formatted} €`;
}

/**
 * Formate un montant avec signe + ou -
 * @param amount - Le montant à formater
 * @param showDecimals - Si true, affiche 2 décimales
 * @returns Le montant formaté avec signe et symbole €
 */
export function formatAmountWithSign(amount: number, showDecimals = true): string {
  const sign = amount >= 0 ? '+' : '';
  return `${sign}${formatAmount(amount, showDecimals)}`;
}

/**
 * Formate une date en français
 * @param date - La date à formater
 * @returns La date formatée (ex: "Janvier 2026")
 */
export function formatMonth(date: Date): string {
  return date.toLocaleDateString('fr-FR', {
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Formate un pourcentage
 * @param value - La valeur (0-100)
 * @returns Le pourcentage formaté (ex: "42%")
 */
export function formatPercentage(value: number): string {
  return `${Math.round(value)}%`;
}
