import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { navItemsFor } from '../constants/navigation.js';
import { ROLE_LABELS } from '../constants/roles.js';
import { Icon, Logo } from '../components/ui/Icon.jsx';
import { NotificationBell } from '../features/notifications/components/NotificationBell.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { cn } from '../utils/cn.js';

/** App shell: role-filtered sidebar (off-canvas below 1024 px), top bar, user menu. */
export function AppLayout() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const [openedAt, setOpenedAt] = useState(location.pathname);

  // Close the mobile menu after navigating.
  if (menuOpen && openedAt !== location.pathname) setMenuOpen(false);
  const openMenu = () => {
    setOpenedAt(location.pathname);
    setMenuOpen(true);
  };

  return (
    <div className="min-h-screen lg:flex">
      {menuOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-navy-950/50 lg:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        id="app-sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-60 flex-col bg-navy-950 text-slate-300 transition-transform',
          'lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          menuOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link to="/dashboard" aria-label="MarketPulse dashboard" className="rounded-md">
            <Logo />
          </Link>
          <button
            type="button"
            className="rounded-md p-1.5 text-slate-400 hover:bg-navy-900 hover:text-white lg:hidden"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <Icon name="close" className="size-5" />
          </button>
        </div>
        <nav aria-label="Main" className="flex-1 space-y-0.5 px-3 py-3">
          {navItemsFor(user.role).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-navy-800 text-white'
                    : 'text-slate-300 hover:bg-navy-900 hover:text-white',
                )
              }
            >
              <Icon name={item.icon} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <p className="px-5 py-4 text-xs text-slate-400">Build. Analyze. Prioritize. Convert.</p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            type="button"
            className="-ml-1 rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
            onClick={openMenu}
            aria-label="Open menu"
            aria-controls="app-sidebar"
            aria-expanded={menuOpen}
          >
            <Icon name="menu" className="size-5" />
          </button>
          <div className="flex-1" />
          <NotificationBell />
          <UserMenu />
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (
        event.type === 'keydown' ? event.key === 'Escape' : !ref.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-slate-100"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-accent-600 text-sm font-semibold text-white">
          {user.name.charAt(0).toUpperCase()}
        </span>
        <span className="hidden sm:block">
          <span className="block text-sm font-medium text-slate-800">{user.name}</span>
          <span className="block text-xs text-slate-500">{ROLE_LABELS[user.role]}</span>
        </span>
        <Icon name="chevronDown" className="size-4 text-slate-400" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-48 rounded-lg bg-white py-1 shadow-lg ring-1 ring-slate-200"
        >
          <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500 sm:hidden">
            {user.name} · {ROLE_LABELS[user.role]}
          </p>
          <Link
            role="menuitem"
            to="/profile"
            onClick={() => setOpen(false)}
            className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            Profile
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={logout}
            className="block w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
