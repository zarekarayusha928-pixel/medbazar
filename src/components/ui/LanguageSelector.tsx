import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { SUPPORTED_LANGUAGES, switchLanguage, SupportedLangCode } from '../../i18n';

interface LanguageSelectorProps {
  className?: string;
  variant?: 'header' | 'compact' | 'modal';
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  className = '',
  variant = 'header',
}) => {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentLangCode = (i18n.language?.substring(0, 2) || 'en') as SupportedLangCode;
  const currentLang = SUPPORTED_LANGUAGES.find((l) => l.code === currentLangCode) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = async (code: SupportedLangCode) => {
    await switchLanguage(code);
    setIsOpen(false);
  };

  if (variant === 'modal') {
    return (
      <div className={`flex items-center gap-1 p-1 bg-canvas border border-line rounded-lg ${className}`}>
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isActive = currentLangCode === lang.code;
          return (
            <button
              key={lang.code}
              type="button"
              onClick={() => handleSelect(lang.code)}
              className={`flex-1 py-1.5 px-2.5 text-label font-medium rounded-md transition-colors ${
                isActive
                  ? 'bg-surface text-ink font-semibold shadow-card'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {lang.nativeName}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-line bg-surface text-label font-medium text-ink hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar transition-colors"
        aria-expanded={isOpen}
        aria-haspopup="true"
        title="Change Language / भाषा बदला"
      >
        <Globe className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.7} />
        <span className="hidden sm:inline">{currentLang.nativeName}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-ink-subtle transition-transform ${isOpen ? 'rotate-180' : ''}`} strokeWidth={1.7} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-40 rounded-card bg-surface border border-line shadow-popover py-1 z-[100]">
          <div className="px-3 py-1.5 text-[11px] font-medium text-ink-muted border-b border-line">
            Select language
          </div>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isActive = currentLangCode === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleSelect(lang.code)}
                className={`w-full flex items-center justify-between px-3 py-2 text-label-md transition-colors ${
                  isActive
                    ? 'bg-tint-lime-bg text-tint-lime-fg font-semibold'
                    : 'text-ink hover:bg-surface-subtle'
                }`}
              >
                <span>{lang.nativeName}</span>
                {isActive && <Check className="w-3.5 h-3.5" strokeWidth={1.7} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
