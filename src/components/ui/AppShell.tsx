import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronLeft, LucideIcon, Menu, Pill, Search, X } from 'lucide-react';
import { clsx } from 'clsx';
import { ThemeToggle } from './ThemeToggle';

export interface SidebarNavChild {
  label: string;
  path: string;
  badge?: string | number;
}

export interface SidebarNavItem {
  label: string;
  path?: string;
  icon: LucideIcon;
  badge?: string | number;
  exact?: boolean;
  children?: SidebarNavChild[];
}

export interface SidebarNavGroup {
  title: string;
  items: SidebarNavItem[];
}

export interface AppShellProps {
  portalLabel: string;
  brandHref: string;
  groups: SidebarNavGroup[];
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  onSearchSubmit?: (val: string) => void;
  topbarLeft?: React.ReactNode;
  topbarRight?: React.ReactNode;
  sidebarFooter?: React.ReactNode;
  skipHref?: string;
  skipLabel?: string;
  children: React.ReactNode;
}

function matchPath(pathname: string, target: string, exact?: boolean): boolean {
  const [targetPath, targetQuery] = target.split('?');
  if (targetQuery) return false;
  if (exact) return pathname === targetPath;
  if (targetPath === '/pharmacy' || targetPath === '/admin') return pathname === targetPath;
  return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
}

export const AppShell: React.FC<AppShellProps> = ({
  portalLabel,
  brandHref,
  groups,
  searchPlaceholder = 'Search...',
  searchValue,
  onSearchChange,
  onSearchSubmit,
  topbarLeft,
  topbarRight,
  sidebarFooter,
  skipHref = '#app-main-content',
  skipLabel = 'Skip to main content',
  children,
}) => {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState('');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    groups.forEach((g) =>
      g.items.forEach((item) => {
        if (item.children && item.children.length > 0) {
          initial[item.label] = true;
        }
      })
    );
    return initial;
  });

  const activeSearch = searchValue ?? localSearch;

  const handleSearchChange = (v: string) => {
    if (onSearchChange) onSearchChange(v);
    else setLocalSearch(v);
  };

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit?.(activeSearch);
  };

  const toggleSubmenu = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const renderBrand = (isCollapsed: boolean) => (
    <Link
      to={brandHref}
      onClick={() => setMobileOpen(false)}
      className="flex items-center gap-3 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-lg"
    >
      <div className="w-9 h-9 rounded-xl bg-accent text-accent-ink flex items-center justify-center shrink-0">
        <Pill className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
      </div>
      {!isCollapsed && (
        <div className="min-w-0 leading-tight">
          <span className="block text-[15px] font-semibold text-white tracking-tight truncate">
            Med Bazar
          </span>
          <span className="block text-[11px] text-sidebar-muted truncate mt-0.5">
            {portalLabel}
          </span>
        </div>
      )}
    </Link>
  );

  const renderNav = (isCollapsed: boolean, onNavigate?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label={`${portalLabel} navigation`}>
      {groups.map((group) => (
        <div key={group.title}>
          {!isCollapsed && (
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-sidebar-muted">
              {group.title}
            </p>
          )}
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const hasChildren = Boolean(item.children && item.children.length > 0);
              const isExpanded = Boolean(openGroups[item.label]);
              const isActive = item.path
                ? matchPath(location.pathname, item.path, item.exact)
                : hasChildren &&
                  item.children!.some((c) => matchPath(location.pathname, c.path));

              if (hasChildren && !isCollapsed) {
                return (
                  <div key={item.label}>
                    <button
                      type="button"
                      onClick={() => toggleSubmenu(item.label)}
                      aria-expanded={isExpanded}
                      className={clsx(
                        'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors duration-150 relative',
                        isActive
                          ? 'text-accent bg-sidebar-active/70'
                          : 'text-sidebar-text hover:bg-sidebar-hover hover:text-white'
                      )}
                    >
                      <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.7} />
                      <span className="flex-1 text-left truncate">{item.label}</span>
                      <ChevronDown
                        className={clsx(
                          'w-4 h-4 text-sidebar-muted transition-transform duration-150',
                          isExpanded && 'rotate-180'
                        )}
                        strokeWidth={1.7}
                      />
                    </button>

                    {isExpanded && (
                      <div className="mt-1 ml-7 pl-3 border-l border-sidebar-border space-y-0.5">
                        {item.children!.map((child) => {
                          const childActive =
                            `${location.pathname}${location.search}` === child.path ||
                            (!child.path.includes('?') && location.pathname === child.path);
                          return (
                            <Link
                              key={child.path}
                              to={child.path}
                              onClick={onNavigate}
                              className={clsx(
                                'flex items-center justify-between px-2.5 py-2 rounded-md text-[13px] transition-colors duration-150',
                                childActive
                                  ? 'text-accent font-medium bg-sidebar-active'
                                  : 'text-sidebar-muted hover:text-white hover:bg-sidebar-hover'
                              )}
                            >
                              <span className="truncate">{child.label}</span>
                              {child.badge !== undefined && child.badge !== 0 && (
                                <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-sidebar-hover text-sidebar-text tabular-nums">
                                  {child.badge}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const target = item.path || item.children?.[0]?.path || brandHref;
              return (
                <Link
                  key={item.label}
                  to={target}
                  onClick={onNavigate}
                  title={isCollapsed ? item.label : undefined}
                  className={clsx(
                    'flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors duration-150 relative overflow-hidden',
                    isCollapsed && 'justify-center px-2',
                    isActive
                      ? 'bg-sidebar-active text-accent'
                      : 'text-sidebar-text hover:bg-sidebar-hover hover:text-white'
                  )}
                >
                  {isActive && (
                    <span
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-accent"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.7} />
                  {!isCollapsed && <span className="flex-1 truncate">{item.label}</span>}
                  {!isCollapsed && item.badge !== undefined && item.badge !== 0 && (
                    <span
                      className={clsx(
                        'text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums',
                        isActive ? 'bg-accent text-accent-ink' : 'bg-sidebar-hover text-sidebar-text'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-canvas text-ink font-sans antialiased">
      <a
        href={skipHref}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:px-4 focus:py-2 focus:bg-accent focus:text-accent-ink focus:rounded-lg focus:font-semibold focus:text-label-md"
      >
        {skipLabel}
      </a>

      {/* Desktop / Tablet Sidebar */}
      <aside
        className={clsx(
          'hidden md:flex flex-col bg-sidebar text-sidebar-text fixed inset-y-0 left-0 z-30 transition-all duration-150',
          collapsed ? 'w-[72px]' : 'md:w-[72px] lg:w-60'
        )}
      >
        <div
          className={clsx(
            'h-16 px-4 flex items-center justify-between border-b border-sidebar-border shrink-0',
            collapsed && 'justify-center px-2'
          )}
        >
          <div className="hidden lg:block">{renderBrand(collapsed)}</div>
          <div className="lg:hidden">{renderBrand(true)}</div>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded-md text-sidebar-muted hover:text-white hover:bg-sidebar-hover transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ChevronLeft
              className={clsx('w-4 h-4 transition-transform duration-150', collapsed && 'rotate-180')}
              strokeWidth={1.7}
            />
          </button>
        </div>

        {/* Desktop view respects collapse toggle */}
        <div className="hidden lg:flex flex-col flex-1 min-h-0">
          {renderNav(collapsed)}
        </div>
        {/* Tablet view always shows compact icon rail */}
        <div className="flex lg:hidden flex-col flex-1 min-h-0">
          {renderNav(true)}
        </div>

        {sidebarFooter && (
          <div className="border-t border-sidebar-border p-3 shrink-0">
            {sidebarFooter}
          </div>
        )}
      </aside>

      {/* Main area */}
      <div
        className={clsx(
          'flex-1 flex flex-col min-w-0 transition-all duration-150',
          collapsed ? 'md:pl-[72px]' : 'md:pl-[72px] lg:pl-60'
        )}
      >
        {/* Topbar */}
        <header className="h-16 bg-surface border-b border-line px-4 sm:px-6 lg:px-7 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-2 rounded-lg border border-line text-ink-muted hover:text-ink hover:bg-surface-hover"
            >
              <Menu className="w-5 h-5" strokeWidth={1.7} />
            </button>

            <form
              onSubmit={handleSearchFormSubmit}
              className="relative flex-1 max-w-sm hidden sm:block"
              role="search"
            >
              <Search
                className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.7}
                aria-hidden="true"
              />
              <input
                type="search"
                value={activeSearch}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-line bg-surface-subtle text-body text-ink placeholder:text-ink-subtle hover:border-line-strong focus:bg-surface focus:outline-none focus:ring-2 focus:ring-sidebar/15 focus:border-sidebar dark:focus:ring-accent/20 dark:focus:border-accent"
              />
            </form>

            {topbarLeft && <div className="hidden xl:flex items-center gap-2 shrink-0">{topbarLeft}</div>}
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <ThemeToggle />
            {topbarRight}
          </div>
        </header>

        {/* Page Content */}
        <main
          id={skipHref.replace('#', '')}
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1440px] w-full mx-auto focus:outline-none"
        >
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-ink/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-sidebar text-sidebar-text flex flex-col h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-sidebar-border shrink-0">
              {renderBrand(false)}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-md text-sidebar-muted hover:text-white hover:bg-sidebar-hover"
              >
                <X className="w-5 h-5" strokeWidth={1.7} />
              </button>
            </div>
            {renderNav(false, () => setMobileOpen(false))}
            {sidebarFooter && (
              <div className="border-t border-sidebar-border p-3 shrink-0">{sidebarFooter}</div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};
