import React, { useEffect, useState } from 'react'
import { Routes, Route, useLocation, Navigate, Link } from 'react-router-dom'
import { ShieldAlert, Compass, WifiOff } from 'lucide-react'
import { useAuth } from './context/AuthContext'

import Navbar from './components/Navbar'
import Footer from './components/Footer'
import LandingPage from './components/LandingPage'
import AboutPage from './components/AboutPage'
import ContactPage from './components/ContactPage'
import LoginPage from './components/LoginPage'
import DoctorDashboard from './components/DoctorDashboard'
import PatientDashboard from './components/PatientDashboard'
import AnalysisPage from './components/AnalysisPage'
import BenchmarksPage from './components/BenchmarksPage'
import ArchitecturePage from './components/ArchitecturePage'

// Protected Route Guard: Requires login and avoids displaying empty / unassigned data to unauthenticated users
function RequireAuth({ children, roleRequired, redirectReason }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-[500px] flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
      </div>
    )
  }

  if (!user) {
    const roleParam = roleRequired ? `&role=${roleRequired}` : ''
    const reasonParam = redirectReason ? `&reason=${redirectReason}` : ''
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(location.pathname + location.search)}${roleParam}${reasonParam}`}
        replace
      />
    )
  }

  // Role-based Access Restriction (e.g. Patient cannot access Doctor portal)
  if (roleRequired && user.role !== roleRequired) {
    return (
      <div className="py-24 px-6 max-w-xl mx-auto text-center space-y-6">
        <div className="h-16 w-16 mx-auto rounded-3xl bg-rose-50 border border-rose-200 text-rose-500 flex items-center justify-center shadow-sm">
          <ShieldAlert size={32} />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Access Restricted: {roleRequired === 'doctor' ? 'Clinical Doctors Only' : 'Patients Only'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {roleRequired === 'doctor'
              ? `You are currently logged in as a Patient (${user.full_name}). The Doctor Clinical Suite is strictly restricted to certified medical practitioners.`
              : `You are currently logged in as a Doctor (${user.full_name}). Patient self-service records are intended for registered patients.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            to={user.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard'}
            className="rounded-full bg-slate-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition shadow-sm"
          >
            Go to My {user.role === 'doctor' ? 'Doctor Portal' : 'Patient Portal'}
          </Link>
          <Link
            to="/studio"
            className="rounded-full bg-[#1EB3E8] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#189ECE] transition shadow-sm"
          >
            Launch AI Studio
          </Link>
        </div>
      </div>
    )
  }

  return children
}

function AliasRedirect({ to }) {
  const location = useLocation()
  return <Navigate to={`${to}${location.search}`} replace />
}

function NotFoundPage() {
  return (
    <div className="py-24 px-6 max-w-xl mx-auto text-center space-y-6">
      <div className="h-16 w-16 mx-auto rounded-3xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center shadow-sm">
        <Compass size={30} />
      </div>
      <div className="space-y-2">
        <span className="text-xs font-mono font-bold text-sky-600 uppercase tracking-widest">HTTP 404</span>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Page Not Found</h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          The clinical route you requested does not exist or has moved. Choose a destination below to continue.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to="/"
          className="rounded-full bg-slate-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition shadow-sm"
        >
          Back to Home
        </Link>
        <Link
          to="/studio"
          className="rounded-full bg-[#1EB3E8] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#189ECE] transition shadow-sm"
        >
          Launch AI Studio
        </Link>
        <Link
          to="/contact"
          className="rounded-full border border-slate-300 bg-white px-6 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-sm"
        >
          Contact Support
        </Link>
      </div>
    </div>
  )
}

export default function App() {
  const [isApiOnline, setIsApiOnline] = useState(true)
  const [showA11yMenu, setShowA11yMenu] = useState(false)
  const [highContrast, setHighContrast] = useState(() => localStorage.getItem('perlnest_hc') === '1')
  const [largeText, setLargeText] = useState(() => localStorage.getItem('perlnest_lt') === '1')
  const a11yRef = React.useRef(null)
  const location = useLocation()

  useEffect(() => {
    document.documentElement.classList.toggle('perlnest-high-contrast', highContrast)
    localStorage.setItem('perlnest_hc', highContrast ? '1' : '0')
  }, [highContrast])

  useEffect(() => {
    document.documentElement.classList.toggle('perlnest-large-text', largeText)
    localStorage.setItem('perlnest_lt', largeText ? '1' : '0')
  }, [largeText])

  useEffect(() => {
    if (!showA11yMenu) return
    const onPointerDown = (e) => {
      if (a11yRef.current && !a11yRef.current.contains(e.target)) {
        setShowA11yMenu(false)
      }
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setShowA11yMenu(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [showA11yMenu])

  // Scroll to top & update route-specific document title + meta description
  useEffect(() => {
    window.scrollTo(0, 0)
    const metaByRoute = {
      '/': {
        title: 'PERLNEST — Elevating Dental Care with AI',
        description: 'PERLNEST dental AI radiographic detection, 32-tooth FDI mapping, and clinical EHR management.'
      },
      '/about': {
        title: 'About PERLNEST | Dental AI Clinical Platform',
        description: 'Learn how PERLNEST applies multi-model YOLO computer vision and 32-tooth FDI mapping to clinical dentistry.'
      },
      '/contact': {
        title: 'Contact Clinical Solutions | PERLNEST',
        description: 'Reach PERLNEST clinical support and practice integration specialists for clinics, DSOs, and patients.'
      },
      '/login': {
        title: 'Sign In | PERLNEST Healthcare Portal',
        description: 'Secure sign-in for doctors and patients to access PERLNEST dental radiographs, diagnoses, and appointments.'
      },
      '/register': {
        title: 'Create Account | PERLNEST Healthcare Portal',
        description: 'Register a patient or verified clinician account on PERLNEST.'
      },
      '/doctor/dashboard': {
        title: 'Doctor Clinical Portal | PERLNEST',
        description: 'Manage patients, review panoramic radiographs, save FDI clinical notes, and oversee chairside appointments.'
      },
      '/patient/dashboard': {
        title: 'Patient Dental Health Portal | PERLNEST',
        description: 'View your panoramic X-rays, tooth-by-tooth FDI chart, dentist remarks, cost estimates, and appointments.'
      },
      '/studio': {
        title: 'AI Radiograph Studio | PERLNEST',
        description: 'Interactive multi-model dental OPG radiograph analyzer with 3D anatomical arch and FDI chart.'
      },
      '/benchmarks': {
        title: 'Model Benchmarks & Insights | PERLNEST',
        description: 'Precision, recall, and mAP validation metrics for PERLNEST dental detection and segmentation models.'
      },
      '/architecture': {
        title: 'System Architecture & Scope | PERLNEST',
        description: 'Technical pipeline specifications, spatial fusion rules, and clinical decision-support scope.'
      }
    }
    const meta = metaByRoute[location.pathname] || {
      title: 'Page Not Found (404) | PERLNEST',
      description: 'The requested PERLNEST clinical route could not be found.'
    }
    document.title = meta.title
    const descEl = document.querySelector('meta[name="description"]')
    if (descEl) {
      descEl.setAttribute('content', meta.description)
    }
  }, [location.pathname])

  // Periodic health ping to backend API
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health')
        setIsApiOnline(res.ok)
      } catch {
        setIsApiOnline(false)
      }
    }

    checkHealth()
    const timer = setInterval(checkHealth, 25000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FCFDFF] via-[#F8FAFC] to-[#FFFFFF] text-slate-800 flex flex-col font-sans selection:bg-sky-500 selection:text-white">
      {/* Global Top Navbar (Signature PERLNEST brand, navigation & user session pill) */}
      <Navbar />

      {!isApiOnline && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2 text-center text-xs text-amber-900 flex items-center justify-center gap-2">
          <WifiOff size={14} className="text-amber-600 shrink-0" />
          <span>Clinical backend connection offline. Reconnecting to <code className="font-mono">http://127.0.0.1:5000</code>...</span>
        </div>
      )}

      {/* Main Dynamic Viewport */}
      <main className="flex-1 w-full">
        <Routes>
          {/* Main Website Showcase */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />

          {/* Authentication (Unified Doctor & Patient Sign In) */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<LoginPage />} />

          {/* Clinical Portals (Protected - Requires Login) */}
          <Route
            path="/doctor/dashboard"
            element={
              <RequireAuth roleRequired="doctor" redirectReason="doctor_auth">
                <DoctorDashboard />
              </RequireAuth>
            }
          />
          <Route path="/doctor" element={<AliasRedirect to="/doctor/dashboard" />} />
          <Route
            path="/patient/dashboard"
            element={
              <RequireAuth roleRequired="patient" redirectReason="patient_auth">
                <PatientDashboard />
              </RequireAuth>
            }
          />
          <Route path="/patient" element={<AliasRedirect to="/patient/dashboard" />} />

          {/* AI Radiograph Workstation Studio (Protected - Requires Login) */}
          <Route
            path="/studio"
            element={
              <RequireAuth redirectReason="studio_auth">
                <AnalysisPage isApiOnline={isApiOnline} />
              </RequireAuth>
            }
          />
          <Route path="/app" element={<AliasRedirect to="/studio" />} />
          <Route path="/analysis" element={<AliasRedirect to="/studio" />} />

          {/* Scientific Benchmarks & Architecture */}
          <Route path="/benchmarks" element={<BenchmarksPage />} />
          <Route path="/insights" element={<AliasRedirect to="/benchmarks" />} />
          <Route path="/performance" element={<AliasRedirect to="/benchmarks" />} />
          <Route path="/architecture" element={<ArchitecturePage />} />
          <Route path="/research" element={<AliasRedirect to="/architecture" />} />

          {/* Fallback 404 Page */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      {/* Global Accessibility Preferences Widget (Available Across All Portals) */}
      <div ref={a11yRef} className="fixed bottom-5 left-5 z-40">
        {showA11yMenu && (
          <div className="mb-2 w-60 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl text-xs space-y-3">
            <div className="font-bold text-slate-900">Accessibility Preferences</div>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-slate-600">High Contrast Mode</span>
              <input
                type="checkbox"
                checked={highContrast}
                onChange={(e) => setHighContrast(e.target.checked)}
                className="accent-sky-500 h-4 w-4"
              />
            </label>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-slate-600">Larger Text Size</span>
              <input
                type="checkbox"
                checked={largeText}
                onChange={(e) => setLargeText(e.target.checked)}
                className="accent-sky-500 h-4 w-4"
              />
            </label>
          </div>
        )}
        <button
          type="button"
          onClick={() => setShowA11yMenu((prev) => !prev)}
          title="Accessibility Options"
          className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#00BCD4] text-white shadow-md transition hover:bg-[#00acc1] active:scale-95"
          aria-label="Accessibility settings"
          aria-expanded={showA11yMenu}
        >
          <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24">
            <path d="M12 2c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2zm9 7h-6v13h-2v-6h-2v6H9V9H3V7h18v2z" />
          </svg>
        </button>
      </div>

      {/* Global Corporate Footer */}
      <Footer />
    </div>
  )
}
