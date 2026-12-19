import React, { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  ShieldCheck,
  Users,
  FileText,
  BarChart3,
  ClipboardList,
  GitBranch,
  Pill,
  Coins,
  Settings,
  LogOut,
  Bell,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { AppShell, SidebarNavGroup } from '@/components/ui/AppShell';
import { MockModeToggle } from '@/components/ui/MockModeToggle';
import { LanguageSelector } from '@/components/ui/LanguageSelector';

function getInitials(name?: string): string {
  if (!name) return 'SA';
  return name
    .replace(/\(.*\)/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

export const AdminLayout: React.FC = () => {
  const { t } = useTranslation(['common', 'admin']);
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [globalSearch, setGlobalSearch] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const groups: SidebarNavGroup[] = [
    {
      title: 'Platform',
      items: [
        { label: t('common:nav.dashboard', 'Overview'), path: '/admin', icon: LayoutGrid, exact: true },
        { label: t('common:nav.pharmacies', 'Pharmacies'), path: '/admin/pharmacies', icon: ShieldCheck },
        { label: t('common:nav.users', 'Users'), path: '/admin/users', icon: Users },
        { label: t('common:nav.verifications', 'Approvals'), path: '/admin/verifications', icon: FileText },
        { label: t('common:nav.branches', 'Branches'), path: '/admin/branches', icon: GitBranch },
        { label: t('common:nav.marketplace', 'Medicines'), path: '/admin/medicines', icon: Pill },
        { label: t('common:nav.loyalty', 'Loyalty'), path: '/admin/loyalty', icon: Coins },
      ],
    },
    {
      title: 'Insights',
      items: [
        { label: t('common:nav.reports', 'Analytics'), path: '/admin/reports', icon: BarChart3 },
        { label: 'Audit log', path: '/admin/audit-log', icon: ClipboardList },
        { label: t('common:nav.settings', 'Settings'), path: '/admin/settings', icon: Settings },
      ],
    },
  ];

  const displayName = user?.name?.replace(/\(.*\)/g, '').trim() || 'Super admin';

  const handleSearchSubmit = (q: string) => {
    const trimmed = q.trim();
    if (trimmed) {
      navigate(`/admin/pharmacies?q=${encodeURIComponent(trimmed)}`);
    }
  };

  const handleLogout = () => {
    setProfileMenuOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <AppShell
      portalLabel="Admin"
      brandHref="/admin"
      groups={groups}
      searchPlaceholder="Search pharmacies, users..."
      searchValue={globalSearch}
      onSearchChange={setGlobalSearch}
      onSearchSubmit={handleSearchSubmit}
      skipHref="#admin-main-content"
      skipLabel="Skip to admin console"
      topbarRight={
        <>
          <MockModeToggle className="hidden lg:inline-flex" />
          <LanguageSelector className="hidden sm:inline-block" />

          <Link
            to="/admin/verifications"
            aria-label="Pending approvals"
            className="relative p-2 rounded-lg border border-line bg-surface text-ink-muted hover:text-ink hover:bg-surface-hover transition-colors"
          >
            <Bell className="w-4 h-4" strokeWidth={1.7} />
          </Link>

          {/* User Menu */}
          <div className="relative pl-1">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-expanded={profileMenuOpen}
              className="flex items-center gap-2.5 rounded-lg p-1 hover:bg-surface-hover transition-colors text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar"
            >
              <div className="hidden md:block leading-tight text-right">
                <p className="text-label-md font-semibold text-ink truncate max-w-[140px]">{displayName}</p>
                <p className="text-label text-ink-muted truncate">Super admin</p>
              </div>
              <div className="w-9 h-9 rounded-full bg-surface-subtle border border-line text-ink flex items-center justify-center font-semibold text-label shrink-0">
                {getInitials(displayName)}
              </div>
            </button>

            {profileMenuOpen && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setProfileMenuOpen(false)} aria-hidden="true" />
                <div className="absolute right-0 mt-2 w-52 rounded-card bg-surface border border-line shadow-popover py-1.5 z-30">
                  <div className="px-3.5 py-2 border-b border-line">
                    <p className="text-label-md font-semibold text-ink truncate">{displayName}</p>
                    <p className="text-label text-ink-muted truncate">{user?.email || 'Platform administrator'}</p>
                  </div>
                  <Link
                    to="/admin/settings"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-3.5 py-2 text-label-md text-ink hover:bg-surface-subtle"
                  >
                    Platform settings
                  </Link>
                  <Link
                    to="/pharmacy"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-3.5 py-2 text-label-md text-ink hover:bg-surface-subtle"
                  >
                    Pharmacy console
                  </Link>
                  <Link
                    to="/customer"
                    onClick={() => setProfileMenuOpen(false)}
                    className="block px-3.5 py-2 text-label-md text-ink hover:bg-surface-subtle"
                  >
                    Customer marketplace
                  </Link>
                  <div className="border-t border-line mt-1 pt-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left flex items-center gap-2 px-3.5 py-2 text-label-md text-status-danger hover:bg-status-danger-bg"
                    >
                      <LogOut className="w-3.5 h-3.5" strokeWidth={1.7} />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      }
      sidebarFooter={
        <Link
          to="/customer"
          className="flex items-center justify-center lg:justify-start gap-2.5 px-2.5 py-2 rounded-lg text-label-md text-sidebar-muted hover:text-white hover:bg-sidebar-hover transition-colors"
          title="Exit Admin to Customer Marketplace"
        >
          <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.7} />
          <span className="hidden lg:inline truncate">Exit to Storefront</span>
        </Link>
      }
    >
      <div id="admin-main-content" className="min-w-0">
        <Outlet />
      </div>
    </AppShell>
  );
};
