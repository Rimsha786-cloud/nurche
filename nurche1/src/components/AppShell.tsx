import type { ReactNode } from 'react';
import { LogOut, type LucideIcon } from 'lucide-react';
import { initials } from '../lib/format';

export interface NavEntry {
  key: string;
  label: string;
  icon: LucideIcon;
}

interface AppShellProps {
  profile: { full_name: string; email: string; role: string };
  nav: NavEntry[];
  activeKey: string;
  onNavigate: (key: string) => void;
  onSignOut: () => void | Promise<void>;
  children: ReactNode;
}

export function AppShell({
  profile,
  nav,
  activeKey,
  onNavigate,
  onSignOut,
  children,
}: AppShellProps) {
  const roleLabel = profile.role === 'admin' ? 'Administrator' : 'Teacher';

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-6 py-6">
        <div className="text-xl font-semibold text-white">Nurche</div>
        <div className="mt-1 text-[11px] font-medium uppercase tracking-[0.18em] text-navy-200">
          Teacher Training
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {nav.map((item) => {
          const Icon = item.icon;
          const active = item.key === activeKey;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onNavigate(item.key)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-white/10 text-white'
                  : 'text-navy-200 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white">
            {initials(profile.full_name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-white">{profile.full_name}</div>
            <div className="truncate text-xs text-navy-200">{roleLabel}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-navy-100 hover:bg-white/10"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 bg-navy-950 md:block">
        {sidebar}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-slate-200 bg-white md:hidden">
          <div className="flex items-center justify-between px-4 pt-4">
            <span className="text-lg font-semibold text-navy-900">Nurche</span>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
          <nav className="flex gap-2 overflow-x-auto px-4 pb-3 pt-3">
            {nav.map((item) => {
              const Icon = item.icon;
              const active = item.key === activeKey;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onNavigate(item.key)}
                  className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                    active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}