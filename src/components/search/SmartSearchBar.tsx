import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  Clock,
  TrendingUp,
  Pill,
  Sparkles,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { searchApi, AutocompleteSuggestion, POPULAR_SEARCH_TERMS } from '@/services/api/searchApi';
import { useTranslation } from 'react-i18next';

interface SmartSearchBarProps {
  initialQuery?: string;
  branchId?: string;
  onSearchSubmit?: (query: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const RECENT_SEARCHES_KEY = 'medbazar_recent_searches';
const MAX_RECENT = 6;

export const SmartSearchBar: React.FC<SmartSearchBarProps> = ({
  initialQuery = '',
  branchId,
  onSearchSubmit,
  placeholder,
  autoFocus = false,
  className = '',
  size = 'md',
}) => {
  const { t } = useTranslation(['customer', 'common', 'landing']);
  const navigate = useNavigate();

  const [query, setQuery] = useState(initialQuery);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>([]);
  const [suggestedCorrection, setSuggestedCorrection] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync initial query
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // Load recent searches from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (stored) {
        setRecentSearches(JSON.parse(stored).slice(0, MAX_RECENT));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const saveRecentSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    try {
      const existing = recentSearches.filter((s) => s.toLowerCase() !== clean.toLowerCase());
      const updated = [clean, ...existing].slice(0, MAX_RECENT);
      setRecentSearches(updated);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }
  };

  const removeRecentSearch = (term: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const updated = recentSearches.filter((s) => s !== term);
      setRecentSearches(updated);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  };

  const clearAllRecent = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setRecentSearches([]);
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore
    }
  };

  // Debounced search autocomplete
  const fetchSuggestions = useCallback(
    (searchTerm: string) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      if (!searchTerm.trim()) {
        setSuggestions([]);
        setSuggestedCorrection(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      debounceTimerRef.current = setTimeout(async () => {
        try {
          const res = await searchApi.getAutocomplete(searchTerm, branchId, 6);
          setSuggestions(res.suggestions);
          setSuggestedCorrection(res.suggestedCorrection);
        } catch {
          setSuggestions([]);
        } finally {
          setLoading(false);
        }
      }, 250);
    },
    [branchId]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    setSelectedIndex(-1);
    setIsOpen(true);
    fetchSuggestions(val);
  };

  const executeSearch = (targetQuery: string) => {
    const finalQuery = targetQuery.trim();
    if (!finalQuery) return;
    saveRecentSearch(finalQuery);
    setIsOpen(false);
    if (onSearchSubmit) {
      onSearchSubmit(finalQuery);
    } else {
      navigate(`/customer/medicines?query=${encodeURIComponent(finalQuery)}`);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
      executeSearch(suggestions[selectedIndex].name);
    } else {
      executeSearch(query);
    }
  };

  const handleSuggestionClick = (item: AutocompleteSuggestion) => {
    saveRecentSearch(item.name);
    setIsOpen(false);
    navigate(`/customer/medicines/${item.id}`);
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown') {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setSelectedIndex(-1);
    }
  };

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const sizeClasses = {
    sm: 'py-1.5 pl-8 pr-16 text-xs',
    md: 'py-2.5 sm:py-3 pl-10 pr-20 text-xs sm:text-sm',
    lg: 'py-3.5 sm:py-4 pl-12 pr-24 text-sm sm:text-base',
  }[size];

  const iconSizeClasses = {
    sm: 'w-3.5 h-3.5 left-2.5 top-2.5',
    md: 'w-4 h-4 left-3.5 top-3 sm:top-3.5',
    lg: 'w-5 h-5 left-4 top-3.5 sm:top-4',
  }[size];

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Input Field */}
      <form onSubmit={handleSubmit} className="relative" role="search">
        <label htmlFor="smart-search-input" className="sr-only">
          {placeholder || t('customer:marketplace.searchPlaceholder', 'Search by brand name, generic composition, or salt...')}
        </label>
        <Search
          className={`text-ink-subtle absolute ${iconSizeClasses} pointer-events-none`}
          aria-hidden="true"
        />

        <input
          id="smart-search-input"
          ref={inputRef}
          type="text"
          value={query}
          autoFocus={autoFocus}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={
            placeholder ||
            t('customer:marketplace.searchPlaceholder', 'Search medicines by brand name, salt, category, or Hindi/Marathi terms...')
          }
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls="smart-search-dropdown"
          className={`w-full rounded-xl border border-sand-300 bg-surface text-ink placeholder-gray-400 hover:border-sand-400 focus:outline-none focus:border-pine-600 focus-visible:ring-2 focus-visible:ring-brand-500 font-sans shadow-sm transition-all duration-150 ${sizeClasses}`}
        />

        {/* Clear Button */}
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSuggestions([]);
              setSuggestedCorrection(null);
              inputRef.current?.focus();
            }}
            aria-label="Clear search input"
            className="absolute right-12 top-1/2 -translate-y-1/2 p-1 text-ink-subtle hover:text-ink-muted rounded-full hover:bg-sand-100 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Search Submit Button */}
        <button
          type="submit"
          className="absolute right-1.5 top-1.5 bottom-1.5 px-3 sm:px-4 bg-pine-700 hover:bg-pine-800 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          aria-label={t('common:actions.search', 'Search')}
        >
          {loading ? (
            <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <span>{t('common:actions.search', 'Search')}</span>
          )}
        </button>
      </form>

      {/* Autocomplete & Discovery Dropdown */}
      {isOpen && (
        <div
          id="smart-search-dropdown"
          role="listbox"
          className="absolute left-0 right-0 top-full mt-2 bg-surface rounded-xl border border-sand-300 shadow-xl overflow-hidden z-50 divide-y divide-sand-100 max-h-[480px] overflow-y-auto animate-in fade-in-50 duration-150"
        >
          {/* Typo Correction Suggestion Banner ("Did you mean?") */}
          {suggestedCorrection && (
            <div className="bg-status-success-bg px-4 py-2.5 flex items-center justify-between text-xs border-b border-emerald-100">
              <div className="flex items-center gap-2 text-emerald-900 font-medium">
                <Sparkles className="w-4 h-4 text-status-success shrink-0" />
                <span>
                  Did you mean:{' '}
                  <button
                    type="button"
                    onClick={() => {
                      const corrected = suggestedCorrection.split('(')[0].trim();
                      setQuery(corrected);
                      executeSearch(corrected);
                    }}
                    className="font-bold underline decoration-emerald-600 underline-offset-2 hover:text-status-success focus:outline-none"
                  >
                    {suggestedCorrection}
                  </button>
                </span>
              </div>
            </div>
          )}

          {/* Autocomplete Suggestions (When typing) */}
          {suggestions.length > 0 && (
            <div className="p-2">
              <div className="px-3 py-1.5 text-[10px] font-mono font-semibold uppercase tracking-wider text-ink-subtle">
                Medicines & Compositions
              </div>
              <div className="space-y-0.5">
                {suggestions.map((item, idx) => {
                  const isSelected = selectedIndex === idx;
                  return (
                    <div
                      key={item.id}
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleSuggestionClick(item)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`px-3 py-2.5 rounded-lg cursor-pointer flex items-center justify-between gap-3 transition-colors ${
                        isSelected ? 'bg-sand-100 text-pine-900' : 'hover:bg-sand-50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-md bg-sand-200 text-pine-800 flex items-center justify-center shrink-0 mt-0.5">
                          <Pill className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-ink text-xs sm:text-sm truncate">
                              {item.name}
                            </span>
                            {item.prescriptionRequired && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-status-warning-bg text-status-warning shrink-0">
                                Rx
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-ink-muted truncate">
                            <span className="font-medium text-ink-muted">{item.genericName}</span> •{' '}
                            <span>{item.brand}</span>
                          </p>
                        </div>
                      </div>

                      {/* Price & Branch Stock Status */}
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-ink font-sans">
                          ₹{item.price.toFixed(2)}
                        </div>
                        <div className="text-[10px] font-semibold flex items-center justify-end gap-1">
                          {item.inStock ? (
                            <span className="text-status-success flex items-center gap-0.5">
                              <CheckCircle2 className="w-3 h-3" /> In Stock
                            </span>
                          ) : (
                            <span className="text-status-danger flex items-center gap-0.5">
                              <XCircle className="w-3 h-3" /> Out of Stock
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* When no query or no suggestions: Show Recent Searches & Popular Searches */}
          {suggestions.length === 0 && (
            <>
              {/* Recent Searches */}
              {recentSearches.length > 0 && (
                <div className="p-3">
                  <div className="flex items-center justify-between px-1 mb-2">
                    <span className="text-[10px] font-mono font-semibold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-ink-subtle" /> Recent Searches
                    </span>
                    <button
                      type="button"
                      onClick={clearAllRecent}
                      className="text-[10px] text-ink-subtle hover:text-ink-muted hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((term) => (
                      <div
                        key={term}
                        onClick={() => {
                          setQuery(term);
                          executeSearch(term);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-sand-100 text-ink hover:bg-sand-200 cursor-pointer transition-colors"
                      >
                        <Clock className="w-3 h-3 text-ink-subtle" />
                        <span>{term}</span>
                        <button
                          type="button"
                          onClick={(e) => removeRecentSearch(term, e)}
                          aria-label={`Remove ${term}`}
                          className="hover:text-status-danger p-0.5 text-ink-subtle transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Popular Searches */}
              <div className="p-3 bg-sand-50/50">
                <div className="px-1 mb-2 text-[10px] font-mono font-semibold uppercase tracking-wider text-ink-subtle flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-pine-700" /> Popular Searches
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_SEARCH_TERMS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setQuery(term);
                        executeSearch(term);
                      }}
                      className="px-3 py-1 rounded-full text-xs bg-surface border border-sand-300 text-ink-muted hover:border-pine-600 hover:text-pine-800 hover:bg-sand-50 transition-colors shadow-2xs font-medium"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Quick See All Results Footer (when typing) */}
          {query.trim() && (
            <div className="p-2.5 bg-sand-50 text-center border-t border-sand-200">
              <button
                type="button"
                onClick={() => executeSearch(query)}
                className="text-xs font-semibold text-pine-800 hover:text-pine-900 inline-flex items-center gap-1.5 hover:underline"
              >
                <span>View all search results for &ldquo;{query}&rdquo;</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
