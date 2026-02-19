'use client';

import { useState, useMemo, useRef, useEffect } from 'react';
import {
  type SupportedCountry,
  type LocationOption,
  getAllLocations,
  findLocationOption,
  getCostOfLivingLevel,
  getCostOfLivingLevelLabel,
  getCostOfLivingLevelColor,
  getInternationalCostIndex,
} from '@/lib/costOfLiving';

interface LocationSelectorProps {
  country: SupportedCountry;
  city: string;
  onChange: (country: SupportedCountry, city: string) => void;
  language?: 'fr' | 'en';
  className?: string;
  /** Color theme for A/B comparison mode */
  accentColor?: 'blue' | 'purple';
}

export function LocationSelector({
  country,
  city,
  onChange,
  language = 'fr',
  className = '',
  accentColor = 'blue',
}: LocationSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Get all locations and filter by search
  const allLocations = useMemo(() => getAllLocations(), []);

  const filteredLocations = useMemo(() => {
    if (!search.trim()) return allLocations;
    const searchLower = search.toLowerCase();
    return allLocations.filter((loc) =>
      loc.label.toLowerCase().includes(searchLower)
    );
  }, [allLocations, search]);

  // Current selection
  const currentOption = useMemo(
    () => findLocationOption(country, city),
    [country, city]
  );

  const costIndex = getInternationalCostIndex(country, city);
  const level = getCostOfLivingLevel(costIndex);
  const levelLabel = getCostOfLivingLevelLabel(level, language);
  const levelColor = getCostOfLivingLevelColor(level);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (option: LocationOption) => {
    onChange(option.country, option.city);
    setIsOpen(false);
    setSearch('');
  };

  const handleInputClick = () => {
    setIsOpen(true);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const accentClasses = {
    blue: {
      ring: 'focus-within:ring-blue-500 focus-within:border-blue-500 dark:focus-within:ring-blue-400 dark:focus-within:border-blue-400',
      option: 'hover:bg-blue-50 dark:hover:bg-blue-950/30',
      selected: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
    },
    purple: {
      ring: 'focus-within:ring-purple-500 focus-within:border-purple-500 dark:focus-within:ring-purple-400 dark:focus-within:border-purple-400',
      option: 'hover:bg-purple-50 dark:hover:bg-purple-950/30',
      selected: 'bg-purple-50 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300',
    },
  };

  const accent = accentClasses[accentColor];

  return (
    <div className={`space-y-1 ${className}`} ref={containerRef}>
      {/* Combobox */}
      <div className="relative">
        <div
          className={`flex items-center gap-2 px-4 py-3 border border-input bg-background rounded-xl cursor-pointer transition-all ${accent.ring} ${
            isOpen ? 'ring-2' : ''
          }`}
          onClick={handleInputClick}
        >
          {isOpen ? (
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={language === 'fr' ? 'Rechercher une ville...' : 'Search for a city...'}
              className="flex-1 outline-none bg-transparent text-foreground placeholder-muted-foreground"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <span className="flex-1 text-foreground">
              {currentOption?.label || (language === 'fr' ? 'Sélectionner une ville' : 'Select a city')}
            </span>
          )}
          <svg
            className={`w-5 h-5 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>

        {/* Dropdown */}
        {isOpen && (
          <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-xl shadow-lg max-h-60 overflow-auto">
            {filteredLocations.length === 0 ? (
              <div className="px-4 py-3 text-sm text-muted-foreground text-center">
                {language === 'fr' ? 'Aucun résultat' : 'No results'}
              </div>
            ) : (
              filteredLocations.map((option) => {
                const isSelected = option.country === country && option.city === city;
                const optionLevel = getCostOfLivingLevel(option.costIndex);
                const optionLevelColor = getCostOfLivingLevelColor(optionLevel);

                return (
                  <button
                    key={option.id}
                    onClick={() => handleSelect(option)}
                    className={`w-full px-4 py-2.5 text-left flex items-center justify-between transition-colors ${
                      isSelected ? accent.selected : `text-foreground ${accent.option}`
                    }`}
                  >
                    <span className="text-sm">{option.label}</span>
                    <span className={`text-xs ${optionLevelColor}`}>
                      {getCostOfLivingLevelLabel(optionLevel, language)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Cost of living summary */}
      <div className="flex items-center gap-2 px-1">
        <span className="text-xs text-muted-foreground">
          {language === 'fr' ? 'Coût de la vie :' : 'Cost of living:'}
        </span>
        <span className={`text-xs font-semibold ${levelColor}`}>
          {levelLabel}
        </span>
        <span className="text-xs text-muted-foreground/70">
          ({costIndex > 1 ? '+' : ''}{Math.round((costIndex - 1) * 100)}%)
        </span>
      </div>
    </div>
  );
}
