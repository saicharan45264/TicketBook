import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Ticket, Calendar, BookmarkCheck, ShieldCheck, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const linkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-violet-600 text-white shadow-sm shadow-violet-600/30'
        : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link
          to={isAdmin ? '/admin' : '/'}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-white"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white shadow-md shadow-violet-600/30">
            <Ticket className="h-5 w-5" />
          </span>
          <span>TicketBox</span>
          <span className="hidden rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-violet-300 sm:inline-block">
            District
          </span>
        </Link>

        {isAuthenticated && (
          <nav className="flex items-center gap-1 sm:gap-2">
            {!isAdmin ? (
              <>
                <NavLink to="/" className={linkClass} end>
                  <Calendar className="h-4 w-4" />
                  <span>Events</span>
                </NavLink>
                <NavLink to="/my-bookings" className={linkClass}>
                  <BookmarkCheck className="h-4 w-4" />
                  <span>My Bookings</span>
                </NavLink>
              </>
            ) : (
              <NavLink to="/admin" className={linkClass}>
                <ShieldCheck className="h-4 w-4" />
                <span>Admin</span>
              </NavLink>
            )}
          </nav>
        )}

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-zinc-100">{user.name}</p>
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">{user.role}</p>
              </div>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-sm font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="rounded-full bg-violet-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-violet-500"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
