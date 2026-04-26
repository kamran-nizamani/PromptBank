import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Layout, Plus, Search, User, LogIn, LogOut, Banknote, Menu, X } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function Navigation() {
  const { user, signInWithGoogle, logout } = useAuth();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const links = [
    { name: 'Public Bank', href: '/', icon: Banknote },
    { name: 'Search', href: '/search', icon: Search },
    ...(user ? [{ name: 'My Prompts', href: '/dashboard', icon: Layout }] : []),
  ];

  const closeMenu = () => setIsMobileMenuOpen(false);

  return (
    <nav className="sticky top-0 z-50 w-full border-b border-[#2A2A2A] bg-[#121212]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2 font-sans font-bold text-xl tracking-tight text-white">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-indigo-600 text-white">
              <span className="font-black">P</span>
            </div>
            <span className="hidden xs:block">PromptBank</span>
          </Link>

          <div className="hidden md:flex items-center gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                className={cn(
                  "flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-all duration-200",
                  location.pathname === link.href 
                    ? "bg-indigo-600/10 text-indigo-400" 
                    : "text-gray-400 hover:bg-[#1E1E1E] hover:text-white"
                )}
              >
                <link.icon className="h-4 w-4" />
                {link.name}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {user ? (
            <div className="flex items-center gap-2 sm:gap-4">
              <Link to="/dashboard" className="hidden sm:flex items-center gap-2">
                <img 
                  src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}`} 
                  alt={user.displayName || 'User'} 
                  className="h-8 w-8 rounded-full border border-indigo-500/30"
                  referrerPolicy="no-referrer"
                />
                <span className="text-sm font-medium text-gray-300 line-clamp-1 max-w-[100px]">{user.displayName}</span>
              </Link>
              <button
                onClick={() => logout()}
                className="hidden sm:flex items-center gap-2 rounded-md border border-[#2A2A2A] px-4 py-2 text-sm font-medium text-gray-400 transition-hover hover:bg-[#1E1E1E] active:scale-95"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="hidden sm:flex items-center gap-2 rounded-md bg-indigo-600 px-6 py-2 text-sm font-medium text-white transition-all hover:bg-indigo-500 active:scale-95 shadow-lg shadow-indigo-900/20"
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </Link>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="flex md:hidden items-center justify-center rounded-md p-2 text-gray-400 hover:bg-[#1E1E1E] hover:text-white transition-colors"
          >
            {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-[#2A2A2A] bg-[#121212] overflow-hidden"
          >
            <div className="space-y-1 px-4 pb-6 pt-4">
              {links.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  onClick={closeMenu}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-4 py-4 text-base font-bold transition-all",
                    location.pathname === link.href 
                      ? "bg-indigo-600/10 text-indigo-400" 
                      : "text-gray-400 hover:bg-[#1E1E1E]"
                  )}
                >
                  <link.icon className="h-5 w-5" />
                  {link.name}
                </Link>
              ))}
              <div className="pt-4 border-t border-[#2A2A2A] mt-4 flex flex-col gap-3">
                {user ? (
                  <>
                    <div className="flex items-center gap-3 px-4 py-2">
                      <img 
                        src={user.photoURL || `https://ui-avatars.com/api/?name=${user.displayName}`} 
                        alt={user.displayName || 'User'} 
                        className="h-10 w-10 rounded-full border border-indigo-500/30"
                        referrerPolicy="no-referrer"
                      />
                      <div>
                        <p className="text-sm font-bold text-white leading-none">{user.displayName}</p>
                        <p className="text-xs text-gray-500 mt-1">{user.email}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => { logout(); closeMenu(); }}
                      className="flex items-center gap-3 rounded-md border border-[#2A2A2A] px-4 py-4 text-base font-bold text-gray-400"
                    >
                      <LogOut className="h-5 w-5" />
                      Sign Out
                    </button>
                  </>
                ) : (
                  <Link
                    to="/auth"
                    onClick={closeMenu}
                    className="flex items-center justify-center gap-3 rounded-md bg-indigo-600 px-4 py-4 text-base font-bold text-white shadow-lg shadow-indigo-900/20"
                  >
                    <LogIn className="h-5 w-5" />
                    Sign In to Vault
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
