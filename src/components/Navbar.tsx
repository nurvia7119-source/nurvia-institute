import { LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { User } from 'firebase/auth';
import { NURVIA_LOGO_SRC } from '../data/catalogDefaults';
import type { AppView } from '../types';

interface NavbarProps {
  user: User | null;
  isAdmin: boolean;
  authReady: boolean;
  activeView: AppView;
  onNavigate: (view: AppView, sectionId?: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Navbar({
  user,
  isAdmin,
  authReady,
  activeView,
  onNavigate,
  onSignIn,
  onSignOut,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (view: AppView, sectionId?: string) => {
    setMobileOpen(false);
    onNavigate(view, sectionId);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E6DFD5] no-print">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand */}
        <button
          type="button"
          onClick={() => handleLink('home', 'top')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B0A59] focus-visible:ring-offset-2"
        >
          <img
            src={NURVIA_LOGO_SRC}
            alt="Nurvia logo"
            className="h-9 w-9 rounded-sm object-cover object-[60%_28%] border border-[#E6DFD5] bg-[#FAF4EF]"
            referrerPolicy="no-referrer"
          />
          <span className="font-serif text-xl sm:text-[22px] font-bold tracking-tight text-[#3B0A59] whitespace-nowrap shrink-0">
            Nurvia Institute
          </span>
        </button>

        {/* Zone 2: 4–5 single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5F556B]">
          <button
            type="button"
            onClick={() => handleLink('home', 'courses')}
            className="hover:text-[#3B0A59] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b border-transparent hover:border-[#A67C23]"
          >
            Courses
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'faculty')}
            className="hover:text-[#3B0A59] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b border-transparent hover:border-[#A67C23]"
          >
            Faculty
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'certificates')}
            className="hover:text-[#3B0A59] transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b border-transparent hover:border-[#A67C23]"
          >
            Certificates
          </button>
          {user && (
            <button
              type="button"
              onClick={() => handleLink('my-learning')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b ${
                activeView === 'my-learning'
                  ? 'text-[#3B0A59] border-[#3B0A59]'
                  : 'border-transparent hover:text-[#3B0A59] hover:border-[#A67C23]'
              }`}
            >
              My Learning
            </button>
          )}
          <button
            type="button"
            onClick={() => handleLink('admin')}
            className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b ${
              activeView === 'admin'
                ? 'text-[#3B0A59] border-[#3B0A59] font-semibold'
                : 'border-transparent hover:text-[#3B0A59] hover:border-[#A67C23]'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-[#856117]" />
            Admin Portal
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {!authReady ? (
            <span className="h-9 w-24 bg-[#F3EFE9] animate-pulse hidden sm:block" />
          ) : user ? (
            <div className="hidden md:flex items-center gap-3">
              <button
                type="button"
                onClick={onSignOut}
                title={`Signed in as ${user.email || user.displayName || 'User'}`}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1F1629] border border-[#E6DFD5] bg-white hover:border-[#3B0A59] hover:text-[#3B0A59] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="hidden md:inline-flex items-center px-5 py-2.5 text-xs font-semibold tracking-wide text-white bg-[#3B0A59] hover:bg-[#28063D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#3B0A59] border border-[#E6DFD5] bg-white cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-b border-[#E6DFD5] px-5 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleLink('home', 'courses')}
            className="block w-full text-left py-2.5 text-sm font-medium text-[#1F1629] border-b border-[#F3EFE9] cursor-pointer"
          >
            Courses
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'faculty')}
            className="block w-full text-left py-2.5 text-sm font-medium text-[#1F1629] border-b border-[#F3EFE9] cursor-pointer"
          >
            Faculty
          </button>
          <button
            type="button"
            onClick={() => handleLink('home', 'certificates')}
            className="block w-full text-left py-2.5 text-sm font-medium text-[#1F1629] border-b border-[#F3EFE9] cursor-pointer"
          >
            Certificates
          </button>
          {user && (
            <button
              type="button"
              onClick={() => handleLink('my-learning')}
              className="block w-full text-left py-2.5 text-sm font-medium text-[#1F1629] border-b border-[#F3EFE9] cursor-pointer"
            >
              My Learning
            </button>
          )}
          <button
            type="button"
            onClick={() => handleLink('admin')}
            className="flex items-center gap-2 w-full text-left py-2.5 text-sm font-semibold text-[#3B0A59] border-b border-[#F3EFE9] cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#856117]" />
            Admin Portal
          </button>
          <div className="pt-2">
            {user ? (
              <div className="space-y-2">
                <p className="text-xs text-[#5F556B] truncate">
                  Signed in as {user.email}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignOut();
                  }}
                  className="w-full py-2.5 text-sm font-medium text-[#1F1629] border border-[#E6DFD5] bg-[#FAF8F5] cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onSignIn();
                }}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#3B0A59] cursor-pointer"
              >
                Sign In with Google
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
