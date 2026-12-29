import { Menu, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { ConnectionMode } from '../types';
import { OrangeDiamondLogo } from './ui';

export function TopBar({
  mode,
  projectId,
  appName,
  onOpenMenu,
  onOpenFirebase,
}: {
  mode: ConnectionMode;
  projectId?: string;
  appName?: string;
  onOpenMenu: () => void;
  onOpenFirebase: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#1f1f25] bg-[#0c0c0f]/95 px-4 backdrop-blur-sm sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#25252b] bg-[#141418] text-zinc-300 hover:text-white lg:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="flex min-w-0 items-center gap-2.5">
          <OrangeDiamondLogo className="h-6 w-6 shrink-0" />
          <span className="truncate whitespace-nowrap text-[16px] font-semibold tracking-tight text-white">
            {appName?.trim() || 'AnyPrompt'} Admin
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenFirebase}
        className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
          mode === 'connected'
            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
            : 'border-red-500/35 bg-red-500/10 text-red-300 hover:bg-red-500/15'
        }`}
      >
        {mode === 'connected' ? (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>Connected / Live</span>
            <span className="text-emerald-300/50">·</span>
            <span className="max-w-[160px] truncate font-mono text-[11px]">
              {projectId || 'anyprompt-ee80d'}
            </span>
          </>
        ) : (
          <>
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Firestore Error (Local Fallback)</span>
          </>
        )}
      </button>
    </header>
  );
}
