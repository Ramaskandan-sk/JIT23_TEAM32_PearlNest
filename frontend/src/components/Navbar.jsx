import React, { useState, useEffect, useRef } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Stethoscope,
  Smile,
  ScanLine,
  Menu,
  X,
  LogOut,
  Settings,
  ChevronDown,
  LayoutDashboard
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import PearlLogo from './PearlLogo'
import ProfileSettingsModal from './ProfileSettingsModal'
import { getShortDisplayName } from '../utils/findingUtils'

export default function Navbar() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const accountMenuRef = useRef(null)

  useEffect(() => {
    setMobileMenuOpen(false)
    setAccountMenuOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (!accountMenuOpen) return
    const onPointerDown = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setAccountMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [accountMenuOpen])

  const handleLogout = () => {
    logout()
    setMobileMenuOpen(false)
    setAccountMenuOpen(false)
    navigate('/')
  }

  const handleNavClick = (e, to) => {
    if (mobileMenuOpen) setMobileMenuOpen(false)
    if (!user) {
      if (to === '/studio') {
        e.preventDefault()
        navigate('/login?redirect=/studio&reason=studio_auth')
      } else if (to.includes('doctor')) {
        e.preventDefault()
        navigate('/login?role=doctor&redirect=/doctor/dashboard&reason=doctor_auth')
      } else if (to.includes('patient')) {
        e.preventDefault()
        navigate('/login?role=patient&redirect=/patient/dashboard&reason=patient_auth')
      }
    }
  }

  const portalPath = user?.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard'

  const navLinks = [
    { to: '/about', label: 'About' },
    { to: '/studio', label: 'AI Studio' },
    ...(user
      ? (user.role === 'doctor'
          ? [{ to: '/doctor/dashboard', label: 'Doctor Portal', icon: Stethoscope }]
          : [{ to: '/patient/dashboard', label: 'Patient Portal', icon: Smile }])
      : [
          { to: '/doctor/dashboard', label: 'Doctor Portal', icon: Stethoscope },
          { to: '/patient/dashboard', label: 'Patient Portal', icon: Smile },
        ]),
    { to: '/benchmarks', label: 'Insights' },
    { to: '/architecture', label: 'Architecture' },
    { to: '/contact', label: 'Contact Us' },
  ]

  return (
    <>
      <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md transition">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 sm:px-10 lg:px-12">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2 group shrink-0">
            <PearlLogo className="h-10 text-slate-900 group-hover:text-sky-600 transition" />
          </Link>

          {/* Center Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium text-slate-700 whitespace-nowrap">
            {navLinks.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={(e) => handleNavClick(e, to)}
                className={({ isActive }) =>
                  `flex items-center gap-1 transition ${
                    isActive
                      ? 'text-sky-600 font-semibold'
                      : 'text-slate-700 hover:text-sky-600'
                  }`
                }
              >
                {Icon && <Icon size={14} className={to.includes('doctor') ? 'text-sky-500' : 'text-emerald-500'} />}
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Right Desktop Actions / Account Menu */}
          <div className="hidden lg:flex items-center gap-3">
            {user ? (
              <div ref={accountMenuRef} className="relative flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 shadow-sm"
                >
                  <span className={`h-2 w-2 rounded-full ${user.role === 'doctor' ? 'bg-sky-500' : 'bg-emerald-500'}`} />
                  <span className="truncate max-w-[140px]">{user.full_name}</span>
                  <span className="text-[10px] text-slate-400 font-mono capitalize">({user.role})</span>
                  <ChevronDown size={13} className={`text-slate-400 transition-transform ${accountMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl text-xs space-y-1 z-50"
                  >
                    <div className="px-3 py-2 border-b border-slate-100 mb-1">
                      <div className="font-bold text-slate-900 truncate">{user.full_name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
                    </div>
                    <Link
                      to={portalPath}
                      role="menuitem"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-slate-700 hover:bg-sky-50 hover:text-sky-700 transition"
                    >
                      <LayoutDashboard size={14} className="text-sky-500" />
                      <span>{user.role === 'doctor' ? 'Doctor Portal' : 'Patient Portal'}</span>
                    </Link>
                    <Link
                      to="/studio"
                      role="menuitem"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-slate-700 hover:bg-sky-50 hover:text-sky-700 transition"
                    >
                      <ScanLine size={14} className="text-sky-500" />
                      <span>Launch AI Studio</span>
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false)
                        setShowProfileModal(true)
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-slate-700 hover:bg-slate-100 transition text-left"
                    >
                      <Settings size={14} className="text-slate-500" />
                      <span>Profile & Password</span>
                    </button>
                    <div className="border-t border-slate-100 pt-1 mt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 font-semibold text-rose-600 hover:bg-rose-50 transition text-left"
                      >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center rounded-full border border-slate-300 px-5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                >
                  Sign in
                </Link>

                <Link
                  to="/register"
                  className="inline-flex items-center justify-center rounded-full bg-[#1EB3E8] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#189ECE] active:scale-95"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Hamburger Button */}
          <div className="flex lg:hidden items-center gap-2">
            {user && (
              <Link
                to={portalPath}
                className="text-xs font-semibold text-sky-600 truncate max-w-[120px]"
              >
                {getShortDisplayName(user.full_name)}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="rounded-lg p-2 text-slate-700 hover:bg-slate-100 transition"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-6 py-5 shadow-xl space-y-4">
            <nav className="flex flex-col space-y-1.5 text-sm font-medium">
              {navLinks.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={(e) => handleNavClick(e, to)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-xl px-3 py-2 transition ${
                      isActive
                        ? 'bg-sky-50 text-sky-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-sky-600'
                    }`
                  }
                >
                  {Icon && <Icon size={16} className={to.includes('doctor') ? 'text-sky-500' : 'text-emerald-500'} />}
                  <span>{label}</span>
                </NavLink>
              ))}
            </nav>

            <div className="pt-3 border-t border-slate-200 flex flex-col gap-2.5">
              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      setShowProfileModal(true)
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                  >
                    <Settings size={14} />
                    <span>Profile & Password Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 py-2.5 text-xs font-semibold text-rose-600"
                  >
                    <LogOut size={14} />
                    <span>Sign Out ({getShortDisplayName(user.full_name)})</span>
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center rounded-full border border-slate-300 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center rounded-full bg-[#1EB3E8] py-2.5 text-xs font-semibold text-white hover:bg-[#189ECE]"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <ProfileSettingsModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />
    </>
  )
}
