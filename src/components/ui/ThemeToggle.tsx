import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';

export const ThemeToggle: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      className={`p-2 rounded-lg border border-line bg-surface text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar dark:focus-visible:ring-accent ${className}`}
    >
      {isDark ? <Sun className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" /> : <Moon className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />}
    </button>
  );
};
