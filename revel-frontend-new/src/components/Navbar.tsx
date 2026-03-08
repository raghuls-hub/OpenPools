import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/authStore";
import { useQuery } from "@tanstack/react-query";
import { accountsApi } from "../api/client";
import { Bell, LogOut, Settings, User, Calendar, Menu, X } from "lucide-react";
import { useState } from "react";

export default function Navbar() {
  const { isAuthenticated, logout, user } = useAuthStore();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => { logout(); navigate("/login"); };

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-16">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center shadow-[0_0_16px_rgba(99,102,241,0.45)] group-hover:shadow-[0_0_24px_rgba(99,102,241,0.65)] transition-all">
            <span className="text-white text-sm font-bold">R</span>
          </div>
          <span className="font-bold text-lg text-slate-100">Revel</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex items-center gap-1">
          <NavLink to="/events" className={({ isActive }) => isActive ? "nav-link-active" : "nav-link"}>Events</NavLink>
          {isAuthenticated && (
            <>
              <NavLink to="/dashboard" className={({ isActive }) => isActive ? "nav-link-active" : "nav-link"}>Dashboard</NavLink>
            </>
          )}
        </div>

        {/* Right side */}
        <div className="hidden md:flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <Link to="/account" className="flex items-center gap-2 text-sm text-slate-400 hover:text-slate-100 transition-colors">
                {user?.profilePictureThumbnail
                  ? <img src={user.profilePictureThumbnail} className="w-8 h-8 rounded-full object-cover ring-2 ring-brand-500/50" alt="avatar" />
                  : <div className="w-8 h-8 rounded-full bg-brand-500/20 flex items-center justify-center"><User size={16} className="text-brand-400" /></div>
                }
                <span className="font-medium">{user?.preferredName || user?.username}</span>
              </Link>
              <button onClick={handleLogout} className="btn-ghost text-xs py-1.5">
                <LogOut size={15} /> Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary text-sm py-2">Log in</Link>
              <Link to="/register" className="btn-primary text-sm py-2">Sign up</Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button className="md:hidden btn-ghost p-2" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-slate-800 bg-slate-950 px-4 py-4 flex flex-col gap-2 animate-slide-up">
          <Link to="/events" className="nav-link" onClick={() => setMenuOpen(false)}>Events</Link>
          {isAuthenticated ? (
            <>
              <Link to="/dashboard" className="nav-link" onClick={() => setMenuOpen(false)}>Dashboard</Link>
              <Link to="/account" className="nav-link" onClick={() => setMenuOpen(false)}>Account</Link>
              <button onClick={() => { handleLogout(); setMenuOpen(false); }} className="nav-link text-left text-red-400">Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary" onClick={() => setMenuOpen(false)}>Log in</Link>
              <Link to="/register" className="btn-primary" onClick={() => setMenuOpen(false)}>Sign up</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
