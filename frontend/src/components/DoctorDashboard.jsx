import React, { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Stethoscope,
  Users,
  ScanLine,
  Activity,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  FileText,
  Search,
  Plus,
  ArrowRight,
  Eye,
  Clock,
  UserCheck,
  ShieldAlert,
  Save,
  X,
  ExternalLink,
  ChevronRight,
  Layers,
  Sparkles,
  Database,
  CalendarCheck,
  Calculator,
  Printer,
  Download,
  GitCompare,
  Settings
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import ClinicalReportModal from './ClinicalReportModal'
import TreatmentCostEstimator from './TreatmentCostEstimator'
import ScanComparisonModal from './ScanComparisonModal'
import ConfirmModal from './ConfirmModal'
import CopilotDrawer from './CopilotDrawer'
import ProfileSettingsModal from './ProfileSettingsModal'
import PaginationBar from './PaginationBar'
import MedicalImageViewer from './MedicalImageViewer'
import {
  getRowFinding,
  formatScanDate,
  formatScanTime,
  formatScanImageSrc,
  formatDoctorName
} from '../utils/findingUtils'
import { downloadClinicalPdf } from '../utils/pdfDownload'
import { apiFetch, safeParseJson } from '../utils/apiClient'

export default function DoctorDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [patients, setPatients] = useState([])
  const [scans, setScans] = useState([])
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState('patients') // 'patients' | 'scans' | 'appointments'
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedPatientFilter, setSelectedPatientFilter] = useState(null)
  const [scanTriageFilter, setScanTriageFilter] = useState('all') // 'all' | 'pending_notes' | 'diagnosed' | 'caries'
  const [apptStatusFilter, setApptStatusFilter] = useState('all') // 'all' | 'confirmed' | 'completed' | 'cancelled'

  // Modal states
  const [selectedScan, setSelectedScan] = useState(null)
  const [scanModalLoading, setScanModalLoading] = useState(false)
  const [scanModalError, setScanModalError] = useState('')
  const [doctorNotes, setDoctorNotes] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [noteStatusMsg, setNoteStatusMsg] = useState(null) // { type: 'success' | 'error', text: string }
  const [downloadingScanId, setDownloadingScanId] = useState(null)
  const [downloadFeedback, setDownloadFeedback] = useState(null) // { type: 'success' | 'error', text: string }
  const [showCompareModal, setShowCompareModal] = useState(false)
  const [showCopilot, setShowCopilot] = useState(false)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [confirmCancelApptId, setConfirmCancelApptId] = useState(null)
  const [updatingApptId, setUpdatingApptId] = useState(null)
  const [apptActionError, setApptActionError] = useState('')
  const [dashboardSuccess, setDashboardSuccess] = useState('')
  const [patientPage, setPatientPage] = useState(1)
  const [scanPage, setScanPage] = useState(1)
  const [apptPage, setApptPage] = useState(1)
  const PAGE_SIZE = 10
  const downloadTimerRef = useRef(null)
  const successTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current)
      if (successTimerRef.current) clearTimeout(successTimerRef.current)
    }
  }, [])

  const showSuccessBanner = (msg) => {
    setDashboardSuccess(msg)
    if (successTimerRef.current) clearTimeout(successTimerRef.current)
    successTimerRef.current = setTimeout(() => setDashboardSuccess(''), 4500)
  }

  const scheduleDownloadFeedbackClear = (ms) => {
    if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current)
    downloadTimerRef.current = setTimeout(() => setDownloadFeedback(null), ms)
  }

  const handleDownloadPdf = async (scan) => {
    if (!scan) return
    const scanKey = scan.id || 'current'
    await downloadClinicalPdf({
      scan,
      patient: patients.find((p) => p.id === scan.patient_id) || { full_name: scan.patient_name },
      doctor: user,
      onStart: () => {
        setDownloadingScanId(scanKey)
        setDownloadFeedback(null)
      },
      onFinish: (msg) => {
        setDownloadingScanId(null)
        setDownloadFeedback({ type: 'success', text: msg })
        scheduleDownloadFeedbackClear(4000)
      },
      onError: (err) => {
        setDownloadingScanId(null)
        setDownloadFeedback({ type: 'error', text: `Download failed: ${err}` })
        scheduleDownloadFeedbackClear(5000)
      }
    })
  }

  const [showReportModal, setShowReportModal] = useState(false)
  const [showCostModal, setShowCostModal] = useState(false)

  const [showAddPatientModal, setShowAddPatientModal] = useState(false)
  const [newPatient, setNewPatient] = useState({
    full_name: '',
    email: '',
    phone: '',
    dob: '',
    password: ''
  })
  const [addingPatient, setAddingPatient] = useState(false)
  const [addPatientError, setAddPatientError] = useState('')

  // Escape key & scroll lock for active dashboard modals (only close topmost modal)
  useEffect(() => {
    const hasModal = Boolean(selectedScan || scanModalLoading || showAddPatientModal || showCostModal)
    if (!hasModal) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (confirmCancelApptId || showReportModal || showCompareModal || showCopilot || showProfileModal) {
          return
        }
        if (showCostModal) setShowCostModal(false)
        else if (showAddPatientModal) setShowAddPatientModal(false)
        else if (selectedScan) setSelectedScan(null)
      }
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [
    selectedScan,
    scanModalLoading,
    showAddPatientModal,
    showCostModal,
    confirmCancelApptId,
    showReportModal,
    showCompareModal,
    showCopilot,
    showProfileModal
  ])

  // Fetch data
  const fetchData = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [patientsRes, scansRes, apptsRes] = await Promise.all([
        apiFetch('/api/patients'),
        apiFetch('/api/scans'),
        apiFetch('/api/appointments')
      ])

      if (!patientsRes.ok || !scansRes.ok || !apptsRes.ok) {
        const failed = [patientsRes, scansRes, apptsRes].find((r) => !r.ok)
        const errBody = failed ? await safeParseJson(failed) : {}
        throw new Error(errBody.error || 'Failed to load clinical dashboard records.')
      }

      const [pData, sData, aData] = await Promise.all([
        safeParseJson(patientsRes),
        safeParseJson(scansRes),
        safeParseJson(apptsRes)
      ])
      setPatients(pData.patients || [])
      setScans(sData.scans || [])
      setAppointments(aData.appointments || [])
    } catch (err) {
      console.error('Failed to load clinic data:', err)
      setLoadError(err.message || 'Unable to connect to the clinical backend server.')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateApptStatus = async (apptId, status) => {
    setUpdatingApptId(apptId)
    setApptActionError('')
    try {
      const res = await apiFetch(`/api/appointments/${apptId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      })
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || 'Could not update appointment.')
      }
      setAppointments((prev) => prev.map((a) => (a.id === apptId ? { ...a, status } : a)))
      setConfirmCancelApptId(null)
      showSuccessBanner(
        status === 'completed'
          ? 'Appointment marked as completed.'
          : 'Appointment cancelled and time slot reopened.'
      )
    } catch (err) {
      setApptActionError(err.message || 'Failed to update appointment status.')
    } finally {
      setUpdatingApptId(null)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  // View Scan Detail
  const handleOpenScan = async (scanId) => {
    setScanModalLoading(true)
    setScanModalError('')
    setSelectedScan(null)
    setNoteStatusMsg(null)
    try {
      const res = await apiFetch(`/api/scans/${scanId}`)
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load scan details.')
      }
      setSelectedScan(data.scan)
      setDoctorNotes(data.scan.doctor_notes || '')
    } catch (err) {
      setScanModalError(err.message || 'Could not load radiograph details.')
    } finally {
      setScanModalLoading(false)
    }
  }

  // Save Doctor Clinical Notes
  const handleSaveNotes = async () => {
    if (!selectedScan) return
    setSavingNotes(true)
    setNoteStatusMsg(null)
    try {
      const res = await apiFetch(`/api/scans/${selectedScan.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({
          notes: doctorNotes
        })
      })
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save diagnosis notes.')
      }
      setNoteStatusMsg({ type: 'success', text: 'Diagnosis notes saved successfully!' })
      setScans((prev) => prev.map((s) => (s.id === selectedScan.id ? { ...s, doctor_notes: doctorNotes } : s)))
      setSelectedScan((prev) => ({ ...prev, doctor_notes: doctorNotes }))
    } catch (err) {
      setNoteStatusMsg({ type: 'error', text: err.message || 'Error saving clinical notes.' })
    } finally {
      setSavingNotes(false)
    }
  }

  // Create Patient
  const handleCreatePatient = async (e) => {
    e.preventDefault()
    if (!newPatient.password || newPatient.password.length < 6) {
      setAddPatientError('Temporary password must be at least 6 characters.')
      return
    }
    setAddingPatient(true)
    setAddPatientError('')
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          role: 'patient',
          full_name: newPatient.full_name,
          email: newPatient.email,
          phone: newPatient.phone,
          password: newPatient.password,
          extra_info: { dob: newPatient.dob }
        })
      })
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || 'Failed to register patient')
      }
      const createdName = newPatient.full_name
      setShowAddPatientModal(false)
      setNewPatient({ full_name: '', email: '', phone: '', dob: '', password: '' })
      showSuccessBanner(`Patient profile created for ${createdName}.`)
      fetchData()
    } catch (err) {
      setAddPatientError(err.message)
    } finally {
      setAddingPatient(false)
    }
  }

  // Metrics calculations
  const totalScansCount = scans.length
  const totalPatientsCount = patients.length
  const totalCaries = scans.reduce((acc, s) => acc + (s.summary?.caries_assignments || 0), 0)
  const totalRestorations = scans.reduce((acc, s) => {
    const sum = s.summary || {}
    return acc + (sum.filling_assignments || 0) + (sum.crown_assignments || 0) + (sum.implant_assignments || 0)
  }, 0)

  // Filtered lists
  const filteredPatients = patients.filter(p =>
    p.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.phone?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const filteredScans = scans.filter(s => {
    if (selectedPatientFilter && s.patient_id !== selectedPatientFilter.id) return false
    if (scanTriageFilter === 'pending_notes' && Boolean(s.doctor_notes?.trim())) return false
    if (scanTriageFilter === 'diagnosed' && !s.doctor_notes?.trim()) return false
    if (scanTriageFilter === 'caries' && !(s.summary?.caries_assignments > 0)) return false
    if (!searchQuery) return true
    return (
      s.patient_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.id?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })

  const filteredAppointments = appointments.filter(a => {
    if (selectedPatientFilter && a.patient_id !== selectedPatientFilter.id) return false
    if (apptStatusFilter !== 'all' && a.status !== apptStatusFilter) return false
    if (!searchQuery) return true
    return (
      a.patient_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.treatment_type?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.date?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.notes?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })

  useEffect(() => {
    setPatientPage(1)
    setScanPage(1)
    setApptPage(1)
  }, [searchQuery, selectedPatientFilter, scanTriageFilter, apptStatusFilter])

  const pagedPatients = filteredPatients.slice((patientPage - 1) * PAGE_SIZE, patientPage * PAGE_SIZE)
  const pagedScans = filteredScans.slice((scanPage - 1) * PAGE_SIZE, scanPage * PAGE_SIZE)
  const pagedAppointments = filteredAppointments.slice((apptPage - 1) * PAGE_SIZE, apptPage * PAGE_SIZE)

  return (
    <div className="space-y-8 pb-16 max-w-7xl mx-auto px-6 sm:px-10 lg:px-12">
      {/* Top Banner / Doctor Welcome */}
      <div className="relative overflow-hidden rounded-3xl border border-sky-200/90 bg-gradient-to-r from-sky-50 via-white to-blue-50/50 p-8 sm:p-10 shadow-sm">
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-100/70 px-3.5 py-1 text-xs font-semibold text-sky-800">
              <Stethoscope size={13} className="text-sky-600" />
              <span>PERLNEST Doctor Clinical Portal</span>
            </div>
            <h1 className="mt-3 text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {formatDoctorName(user?.full_name)}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              {user?.extra_info?.license ? `License: ${user.extra_info.license} • ` : ''}
              {user?.email} • PERLNEST Clinical Diagnostic Suite
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 shadow-sm"
            >
              <Settings size={14} className="text-slate-500" />
              <span>Profile Settings</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCopilot(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white px-4 py-2.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-50 shadow-sm"
            >
              <Sparkles size={14} className="text-sky-500" />
              <span>AI Copilot</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddPatientModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 shadow-sm"
            >
              <Plus size={15} className="text-sky-500" />
              <span>Add Patient</span>
            </button>

            <Link
              to="/studio"
              className="inline-flex items-center gap-2 rounded-full bg-sky-500 px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-400 active:scale-95 shadow-md shadow-sky-500/20"
            >
              <ScanLine size={15} />
              <span>Launch AI Studio</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert size={16} className="text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={fetchData}
            className="rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 transition shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Stats Grid (Interactive Quick Filters) */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('patients')}
          className="text-left rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-sky-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Patients</span>
            <Users size={16} className="text-sky-500" />
          </div>
          <div className="mt-3 text-3xl font-extrabold font-mono text-slate-900">
            {loading ? '—' : totalPatientsCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">View patient directory</p>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTab('scans'); setScanTriageFilter('all') }}
          className="text-left rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-emerald-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Scans Run</span>
            <ScanLine size={16} className="text-emerald-500" />
          </div>
          <div className="mt-3 text-3xl font-extrabold font-mono text-slate-900">
            {loading ? '—' : totalScansCount}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Browse all radiographs</p>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTab('scans'); setScanTriageFilter('caries') }}
          className="text-left rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-rose-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Caries Flagged</span>
            <AlertTriangle size={16} className="text-rose-500" />
          </div>
          <div className="mt-3 text-3xl font-extrabold font-mono text-rose-600">
            {loading ? '—' : totalCaries}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Filter caries cases</p>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTab('scans'); setScanTriageFilter('all') }}
          className="text-left rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-sky-300 hover:shadow-md"
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Restorations</span>
            <Sparkles size={16} className="text-sky-500" />
          </div>
          <div className="mt-3 text-3xl font-extrabold font-mono text-sky-600">
            {loading ? '—' : totalRestorations}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Fillings, crowns, implants</p>
        </button>
      </div>

      {/* Main Content Area */}
      {dashboardSuccess && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>{dashboardSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setDashboardSuccess('')}
            className="text-emerald-700 hover:text-emerald-900"
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        {/* Controls Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-5">
          {/* Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setActiveTab('patients')}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold transition shrink-0 ${
                activeTab === 'patients'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Users size={14} />
              <span>Patient Directory ({patients.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('scans')}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold transition shrink-0 ${
                activeTab === 'scans'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <ScanLine size={14} />
              <span>Radiology Scans ({scans.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('appointments')}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold transition shrink-0 ${
                activeTab === 'appointments'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <CalendarCheck size={14} />
              <span>Appointments & Schedule ({appointments.length})</span>
            </button>
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-auto sm:min-w-[260px]">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={activeTab === 'patients' ? 'Search patient name, email...' : activeTab === 'scans' ? 'Search scans, patients...' : 'Search appointments, treatments...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-full border border-slate-200 bg-slate-50 py-2 pl-9 pr-8 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Active Patient Filter Chip */}
        {selectedPatientFilter && (
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs">
            <span className="text-sky-900">
              Showing clinical records filtered for <strong>{selectedPatientFilter.full_name}</strong> ({selectedPatientFilter.email})
            </span>
            <button
              type="button"
              onClick={() => setSelectedPatientFilter(null)}
              className="inline-flex items-center gap-1 rounded-full bg-white border border-sky-200 px-3 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100 transition"
            >
              <X size={12} />
              <span>Show All Patients</span>
            </button>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs text-slate-500">
            <div className="h-7 w-7 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
            <span>Loading clinic roster, radiographs, and appointments...</span>
          </div>
        )}

        {/* Tab 1: Patient Directory */}
        {!loading && activeTab === 'patients' && (
          <div className="mt-6">
            {filteredPatients.length === 0 ? (
              <div className="py-16 text-center text-slate-500 text-xs">
                {searchQuery ? 'No patients matching your search query.' : 'No patients registered in the clinic yet.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-3 px-4">Patient Name</th>
                      <th className="py-3 px-4">Contact Info</th>
                      <th className="py-3 px-4">DOB</th>
                      <th className="py-3 px-4">Registered Date</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedPatients.map((p) => (
                      <tr key={p.id} className="transition hover:bg-slate-50/80">
                        <td className="py-4 px-4">
                          <div className="font-bold text-slate-900">{p.full_name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">ID: {p.id.slice(0, 8)}</div>
                        </td>
                        <td className="py-4 px-4 text-slate-700">
                          <div>
                            <a href={`mailto:${p.email}`} className="text-sky-700 hover:underline">
                              {p.email}
                            </a>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {p.phone ? (
                              <a
                                href={`tel:${p.phone.replace(/[^+\d]/g, '')}`}
                                className="hover:text-sky-600 hover:underline"
                              >
                                {p.phone}
                              </a>
                            ) : (
                              'No phone recorded'
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-slate-600">
                          {p.extra_info?.dob || 'N/A'}
                        </td>
                        <td className="py-4 px-4 text-slate-500">
                          {p.created_at ? new Date(p.created_at).toLocaleDateString() : 'Recent'}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPatientFilter(p)
                                setActiveTab('scans')
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100"
                            >
                              <Eye size={12} />
                              <span>View Scans</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/studio?patient_id=${p.id}&patient_name=${encodeURIComponent(p.full_name)}`)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-4 py-1.5 text-[11px] font-semibold text-sky-700 transition hover:bg-sky-500 hover:text-white"
                            >
                              <ScanLine size={13} />
                              <span>Run AI Scan</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <PaginationBar
                  page={patientPage}
                  totalItems={filteredPatients.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPatientPage}
                  itemLabel="patients"
                />
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Radiology Scans */}
        {!loading && activeTab === 'scans' && (
          <div className="mt-6 space-y-4">
            {/* Clinical Triage Filter Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: 'all', label: 'All Scans' },
                  { key: 'pending_notes', label: 'Pending Review' },
                  { key: 'caries', label: 'Caries Flagged' },
                  { key: 'diagnosed', label: 'Diagnosed' }
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setScanTriageFilter(opt.key)}
                    className={`rounded-full px-3.5 py-1 text-[11px] font-semibold border transition ${
                      scanTriageFilter === opt.key
                        ? 'bg-sky-600 text-white border-sky-600 shadow-2xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                {filteredScans.length} shown
              </span>
            </div>

            {filteredScans.length >= 2 && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl bg-sky-50 border border-sky-100">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-sky-600 border border-sky-200 shrink-0">
                    <GitCompare size={16} />
                  </span>
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Longitudinal Scan Progression Available
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Compare patient radiographs side-by-side to track caries remineralization and restorative work.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCompareModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition shadow-xs shrink-0"
                >
                  <GitCompare size={13} className="text-sky-400" />
                  <span>Compare Progression</span>
                </button>
              </div>
            )}
            {filteredScans.length === 0 ? (
              <div className="py-16 text-center text-slate-500 text-xs">
                {searchQuery ? 'No scans matching your search.' : 'No clinical scans recorded yet in patient archive.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Patient</th>
                      <th className="py-3 px-4">Teeth Detected</th>
                      <th className="py-3 px-4">Key Findings</th>
                      <th className="py-3 px-4">Doctor Review</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedScans.map((s) => (
                      <tr key={s.id} className="transition hover:bg-slate-50/80">
                        <td className="py-4 px-4 text-slate-600">
                          <div className="font-semibold text-slate-900">
                            {formatScanDate(s)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {formatScanTime(s)}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="font-bold text-slate-900">{s.patient_name || 'Patient'}</div>
                          <div className="text-[10px] text-slate-400 font-mono">ID: {s.patient_id?.slice(0, 8)}</div>
                        </td>
                        <td className="py-4 px-4 font-mono font-semibold text-slate-700">
                          {s.summary?.teeth_detected ?? '-'} / 32
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex flex-wrap gap-1.5">
                            {s.summary?.caries_assignments > 0 ? (
                              <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[10px] font-semibold text-rose-700">
                                {s.summary.caries_assignments} Caries
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-medium text-emerald-700">
                                No Caries
                              </span>
                            )}
                            {s.summary?.filling_assignments > 0 && (
                              <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-[10px] font-medium text-sky-700">
                                {s.summary.filling_assignments} Fillings
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          {s.doctor_notes ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                              <CheckCircle2 size={13} />
                              <span>Diagnosed</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600">
                              <Clock size={13} />
                              <span>Pending Notes</span>
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <button
                            onClick={() => handleOpenScan(s.id)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-1.5 text-[11px] font-semibold text-slate-800 transition hover:bg-slate-100"
                          >
                            <Eye size={13} />
                            <span>Review & Notes</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <PaginationBar
                  page={scanPage}
                  totalItems={filteredScans.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setScanPage}
                  itemLabel="scans"
                />
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Appointments & Schedule */}
        {!loading && activeTab === 'appointments' && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Clinical Chairside Schedule</h3>
                <p className="text-xs text-slate-500">Upcoming consultations, restorative procedures, and oral exams</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: 'all', label: 'All' },
                  { key: 'confirmed', label: 'Confirmed' },
                  { key: 'completed', label: 'Completed' },
                  { key: 'cancelled', label: 'Cancelled' }
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setApptStatusFilter(opt.key)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition ${
                      apptStatusFilter === opt.key
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                  {filteredAppointments.length} Shown
                </span>
              </div>
            </div>

            {apptActionError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {apptActionError}
              </div>
            )}

            {filteredAppointments.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">
                <CalendarCheck size={36} className="mx-auto text-slate-300 mb-2" />
                <p className="font-semibold text-slate-700">
                  {searchQuery || selectedPatientFilter ? 'No appointments match your current filter.' : 'No appointments scheduled.'}
                </p>
                <p className="mt-1 text-slate-400">
                  {searchQuery || selectedPatientFilter ? 'Clear the search or patient filter to view all appointments.' : 'Patient bookings from their portal will automatically appear here.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold text-[11px]">
                      <th className="py-3.5 px-4">Patient</th>
                      <th className="py-3.5 px-4">Date & Window</th>
                      <th className="py-3.5 px-4">Treatment Category</th>
                      <th className="py-3.5 px-4">Clinical Notes</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Chairside Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedAppointments.map((appt) => (
                      <tr key={appt.id} className="hover:bg-slate-50/50">
                        <td className="py-3.5 px-4 font-bold text-slate-900">{appt.patient_name || 'Patient'}</td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800">{appt.date}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{appt.time_slot}</div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-800 font-medium">{appt.treatment_type}</td>
                        <td className="py-3.5 px-4 text-slate-500 max-w-[200px] truncate">{appt.notes || '—'}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase border ${
                              appt.status === 'confirmed'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : appt.status === 'completed'
                                ? 'bg-slate-100 text-slate-600 border-slate-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {appt.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-1.5">
                          {appt.status === 'confirmed' && (
                            <>
                              <button
                                type="button"
                                disabled={updatingApptId === appt.id}
                                onClick={() => handleUpdateApptStatus(appt.id, 'completed')}
                                className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-[11px] font-semibold transition disabled:opacity-50"
                              >
                                Mark Completed
                              </button>
                              <button
                                type="button"
                                disabled={updatingApptId === appt.id}
                                onClick={() => setConfirmCancelApptId(appt.id)}
                                className="px-3 py-1 rounded-full bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 text-[11px] font-semibold transition disabled:opacity-50"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <PaginationBar
                  page={apptPage}
                  totalItems={filteredAppointments.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setApptPage}
                  itemLabel="appointments"
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Scan Loading Overlay */}
      {scanModalLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs">
          <div className="rounded-3xl bg-white p-8 shadow-2xl border border-slate-200 flex flex-col items-center gap-3 text-xs text-slate-600">
            <div className="h-8 w-8 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
            <span className="font-semibold text-slate-800">Loading high-resolution radiograph & FDI findings...</span>
          </div>
        </div>
      )}

      {/* Scan Modal Fetch Error Banner */}
      {scanModalError && !selectedScan && (
        <div className="fixed bottom-6 right-6 z-50 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 shadow-lg flex items-center gap-3">
          <span>{scanModalError}</span>
          <button type="button" onClick={() => setScanModalError('')} className="text-rose-500 hover:text-rose-700">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Clinical Review & Notes Modal */}
      {selectedScan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto"
          onClick={() => setSelectedScan(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Clinical Radiograph Review"
        >
          <div
            className="relative w-full max-w-4xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-600">
                  PERLNEST Clinical Review
                </div>
                <h3 className="text-xl font-bold text-slate-900">
                  Patient: {selectedScan.patient_name}
                </h3>
                <div className="text-xs text-slate-500">
                  Scan Date: {formatScanDate(selectedScan)} {formatScanTime(selectedScan)}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {downloadFeedback && (
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                    downloadFeedback.type === 'error'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    {downloadFeedback.text}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowCopilot(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition shadow-xs"
                >
                  <Sparkles size={13} />
                  <span>SOAP Copilot</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(selectedScan)}
                  disabled={downloadingScanId === (selectedScan.id || 'current')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#102B38] to-[#1EB3E8] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-95 transition shadow-xs disabled:opacity-50"
                  title="Direct 1-Click Download of official clinical PDF report"
                >
                  {downloadingScanId === (selectedScan.id || 'current') ? (
                    <div className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  ) : (
                    <Download size={13} />
                  )}
                  <span>{downloadingScanId === (selectedScan.id || 'current') ? 'Generating...' : 'Download PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-xs"
                >
                  <FileText size={13} />
                  <span>Report Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCostModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-4 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition shadow-xs"
                >
                  <Calculator size={13} className="text-sky-600" />
                  <span>Cost Estimator</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedScan(null)}
                  className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                  aria-label="Close scan review"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="mt-6 space-y-6">
              {/* Interactive Radiograph Viewer (Split Wipe, Side-by-Side, Zoom & Fullscreen) */}
              {formatScanImageSrc(selectedScan.annotated_image || selectedScan.original_image) && (
                <MedicalImageViewer result={selectedScan} />
              )}

              {/* Summary Stats */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                  <div className="text-xs text-slate-500">Teeth Detected</div>
                  <div className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
                    {selectedScan.summary?.teeth_detected ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                  <div className="text-xs text-slate-500">Caries Lesions</div>
                  <div className="text-2xl font-extrabold font-mono text-rose-600 mt-1">
                    {selectedScan.summary?.caries_assignments ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                  <div className="text-xs text-slate-500">Fillings</div>
                  <div className="text-2xl font-extrabold font-mono text-sky-600 mt-1">
                    {selectedScan.summary?.filling_assignments ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                  <div className="text-xs text-slate-500">Crowns & Implants</div>
                  <div className="text-2xl font-extrabold font-mono text-slate-800 mt-1">
                    {(selectedScan.summary?.crown_assignments ?? 0) + (selectedScan.summary?.implant_assignments ?? 0)}
                  </div>
                </div>
              </div>

              {/* Tooth-by-Tooth Breakdown Table (if rows exist) */}
              {selectedScan.rows && selectedScan.rows.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-800 mb-3">
                    Tooth-by-Tooth FDI Findings Ledger
                  </h4>
                  <div className="max-h-48 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 text-[10px] text-slate-500">
                        <tr>
                          <th className="pb-2">Tooth (FDI)</th>
                          <th className="pb-2">Caries</th>
                          <th className="pb-2">Restorations</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {selectedScan.rows.map((row, idx) => {
                          const finding = getRowFinding(row)
                          const isCaries = finding.toLowerCase().includes('caries')
                          const restorations = []
                          if (finding.toLowerCase().includes('filling') || row.Filling === 'Yes') restorations.push('Filling')
                          if (finding.toLowerCase().includes('crown') || row.Crown === 'Yes') restorations.push('Crown')
                          if (finding.toLowerCase().includes('implant') || row.Implant === 'Yes') restorations.push('Implant')

                          return (
                            <tr key={idx} className="hover:bg-white">
                              <td className="py-2 font-mono font-bold text-sky-700">
                                Tooth {row.FDI || row.tooth_id || row.Tooth || idx + 1}
                              </td>
                              <td className="py-2">
                                {isCaries ? (
                                  <span className="text-rose-600 font-semibold">Caries Detected</span>
                                ) : (
                                  <span className="text-slate-400">Clear</span>
                                )}
                              </td>
                              <td className="py-2 text-slate-700">
                                {restorations.length > 0 ? restorations.join(', ') : 'None'}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Doctor Clinical Notes Editor */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-900">
                    Clinical Diagnosis & Treatment Plan
                  </label>
                  <span className="text-[11px] text-slate-500">Synced to patient's health portal</span>
                </div>
                <textarea
                  rows={4}
                  value={doctorNotes}
                  onChange={(e) => setDoctorNotes(e.target.value)}
                  placeholder="Enter clinical assessment, recommendations (e.g. Tooth 36 restoration scheduled; hygiene follow-up)..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none leading-relaxed"
                />

                <div className="flex items-center justify-between pt-2">
                  <div className="text-xs">
                    {noteStatusMsg && (
                      <span className={noteStatusMsg.type === 'success' ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>
                        {noteStatusMsg.text}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveNotes}
                    disabled={savingNotes}
                    className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-5 py-2 text-xs font-semibold text-white transition hover:bg-sky-400 disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{savingNotes ? 'Saving...' : 'Save Diagnosis'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Patient Modal */}
      {showAddPatientModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setShowAddPatientModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Register New Patient"
        >
          <div
            className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Register New Patient</h3>
              <button
                type="button"
                onClick={() => setShowAddPatientModal(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 transition"
              >
                <X size={18} />
              </button>
            </div>

            {addPatientError && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {addPatientError}
              </div>
            )}

            <form onSubmit={handleCreatePatient} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-medium mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Jane Doe"
                  value={newPatient.full_name}
                  onChange={(e) => setNewPatient({ ...newPatient, full_name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="jane.doe@example.com"
                  value={newPatient.email}
                  onChange={(e) => setNewPatient({ ...newPatient, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Phone Number</label>
                <input
                  type="tel"
                  placeholder="+1 (555) 000-0000"
                  value={newPatient.phone}
                  onChange={(e) => setNewPatient({ ...newPatient, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={newPatient.dob}
                  onChange={(e) => setNewPatient({ ...newPatient, dob: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Temporary Portal Password * (min 6 chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Enter temporary patient password"
                  value={newPatient.password}
                  onChange={(e) => setNewPatient({ ...newPatient, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 font-mono focus:border-sky-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddPatientModal(false)}
                  className="rounded-full border border-slate-200 bg-white px-5 py-2 text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingPatient}
                  className="rounded-full bg-sky-500 px-5 py-2 font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
                >
                  {addingPatient ? 'Registering...' : 'Register Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clinical PDF Report Modal */}
      <ClinicalReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        scan={selectedScan}
        patient={{ full_name: selectedScan?.patient_name, id: selectedScan?.patient_id }}
        doctor={user}
      />

      {/* Treatment Cost Estimator Modal */}
      {showCostModal && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto"
          onClick={() => setShowCostModal(false)}
        >
          <div
            className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <TreatmentCostEstimator
              findings={selectedScan}
              patientName={selectedScan?.patient_name}
              onClose={() => setShowCostModal(false)}
            />
          </div>
        </div>
      )}

      {/* Longitudinal Radiograph Comparison Modal */}
      <ScanComparisonModal
        isOpen={showCompareModal}
        onClose={() => setShowCompareModal(false)}
        scans={filteredScans}
        patientName={
          selectedPatientFilter
            ? selectedPatientFilter.full_name
            : searchQuery
            ? `Filtered: ${searchQuery}`
            : 'Practice Patient Cohort'
        }
      />

      {/* Doctor AI Copilot Drawer */}
      <CopilotDrawer
        isOpen={showCopilot}
        onClose={() => setShowCopilot(false)}
        role="doctor"
        scan={selectedScan || scans[0] || null}
        onApplySoapNote={selectedScan ? (text) => {
          setDoctorNotes((prev) => (prev ? `${prev}\n\n${text}` : text))
          setShowCopilot(false)
        } : null}
      />

      {/* Cancel Appointment Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(confirmCancelApptId)}
        onClose={() => setConfirmCancelApptId(null)}
        onConfirm={() => confirmCancelApptId && handleUpdateApptStatus(confirmCancelApptId, 'cancelled')}
        title="Cancel Scheduled Appointment"
        message="Are you sure you want to cancel this patient appointment? The slot will immediately become open for rebooking."
        confirmText="Cancel Appointment"
        cancelText="Keep Appointment"
        loading={Boolean(confirmCancelApptId && updatingApptId === confirmCancelApptId)}
      />

      {/* Profile & Password Settings Modal */}
      <ProfileSettingsModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />
    </div>
  )
}
