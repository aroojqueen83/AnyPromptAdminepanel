import {
  LayoutDashboard,
  Film,
  Image as ImageIcon,
  Star,
  FolderKanban,
  Megaphone,
  ListOrdered,
  Bell,
  Settings,
  Building2,
  Database,
  X,
} from 'lucide-react';
import type { ConnectionMode, NavSection } from '../types';
import { OrangeDiamondLogo } from './ui';

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'video-posts', label: 'Video Posts', icon: Film },
  { id: 'image-posts', label: 'Image Posts', icon: ImageIcon },
  { id: 'featured-posts', label: 'Featured Posts', icon: Star },
  { id: 'categories', label: 'Categories', icon: FolderKanban },
  { id: 'ads', label: 'Ads', icon: Megaphone },
  { id: 'pagination', label: 'Pagination', icon: ListOrdered },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'studio', label: 'Studio Info', icon: Building2 },
  { id: 'firebase', label: 'Firebase Setup', icon: Database },
];

export function Sidebar({
  active,
  onSelect,
  mobileOpen,
  onCloseMobile,
  videoPostCount,
  imagePostCount,
  featuredPostCount,
  categoryCount,
  mode,
  projectId,
  appName,
}: {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  videoPostCount: number;
  imagePostCount: number;
  featuredPostCount: number;
  categoryCount: number;
  mode: ConnectionMode;
  projectId: string;
  appName?: string;
}) {
  const renderNavContent = () => (
    <div className="flex h-full flex-col bg-[#0c0c0f]">
      {/* Brand header inside mobile drawer */}
      <div className="flex h-16 items-center justify-between border-b border-[#1f1f25] px-5 lg:hidden">
        <div className="flex items-center gap-2.5">
          <OrangeDiamondLogo className="h-6 w-6 shrink-0" />
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-tight text-white">
            {appName?.trim() || 'AnyPrompt'} Admin
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-md p-1.5 text-zinc-400 hover:bg-[#1a1a20] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation links */}
      <nav
        className="flex-1 space-y-1 overflow-y-auto px-3 py-5"
        aria-label="Primary"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          const count =
            item.id === 'video-posts'
              ? videoPostCount
              : item.id === 'image-posts'
                ? imagePostCount
                : item.id === 'featured-posts'
                  ? featuredPostCount
                  : item.id === 'categories'
                    ? categoryCount
                    : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'orange-gradient text-white shadow-sm shadow-[#ff4d00]/20'
                  : 'text-zinc-400 hover:bg-[#16161b] hover:text-zinc-100'
              }`}
            >
              <span className="flex items-center gap-3 whitespace-nowrap">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? 'text-white'
                      : 'text-zinc-500 group-hover:text-zinc-300'
                  }`}
                />
                <span>{item.label}</span>
              </span>
              {count !== null && (
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive ? 'text-white/90' : 'text-zinc-500'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom connection summary */}
      <div className="border-t border-[#1f1f25] p-4">
        <button
          type="button"
          onClick={() => {
            onSelect('firebase');
            onCloseMobile();
          }}
          className="w-full rounded-lg border border-[#23232a] bg-[#121216] px-3 py-2.5 text-left transition-colors hover:border-[#34343e]"
        >
          <div className="text-[11px] font-medium text-zinc-400">
            Firestore Status
          </div>
          <div
            className={`mt-1 truncate font-mono text-xs font-medium ${
              mode === 'connected' ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {mode === 'connected'
              ? `Live · ${projectId}`
              : 'Offline fallback'}
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-[248px] shrink-0 border-r border-[#1f1f25] lg:block">
        {renderNavContent()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] border-r border-[#23232a] shadow-2xl">
            {renderNavContent()}
          </aside>
        </div>
      )}
    </>
  );
}
