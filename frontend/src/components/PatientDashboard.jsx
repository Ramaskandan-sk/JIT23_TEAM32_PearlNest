import React, { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  User,
  Activity,
  ShieldCheck,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  UploadCloud,
  FileText,
  Eye,
  X,
  Sparkles,
  Stethoscope,
  Smile,
  Info,
  ArrowRight,
  Database,
  CalendarCheck,
  Plus,
  Trash2,
  Calculator,
  Printer,
  Download,
  ChevronRight,
  GitCompare,
  TrendingUp,
  Heart,
  Settings,
  Layers
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import ClinicalReportModal from './ClinicalReportModal'
import TreatmentCostEstimator from './TreatmentCostEstimator'
import ScanComparisonModal from './ScanComparisonModal'
import ConfirmModal from './ConfirmModal'
import CopilotDrawer from './CopilotDrawer'
import ProfileSettingsModal from './ProfileSettingsModal'
import PaginationBar from './PaginationBar'
import { formatScanDate, formatScanImageSrc, getRowFinding, renderFindingBadge, formatDoctorName } from '../utils/findingUtils'
import { downloadClinicalPdf } from '../utils/pdfDownload'
import { apiFetch, safeParseJson } from '../utils/apiClient'

export default function PatientDashboard() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('scans') // 'scans' | 'appointments' | 'estimator'

  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [selectedScan, setSelectedScan] = useState(null)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState('')
  const [downloadingScanId, setDownloadingScanId] = useState(null)
  const [downloadFeedback, setDownloadFeedback] = useState(null) // { type: 'success' | 'error', text: string }
  const [showCompareModal, setShowCompareModal] = useState(false)
  const [showCopilot, setShowCopilot] = useState(false)
  const [showProfileModal, setShowProfileModal] = useState(false)
  const [patientEducationMode, setPatientEducationMode] = useState(false)
  const [scanPage, setScanPage] = useState(1)
  const [apptPage, setApptPage] = useState(1)
  const PAGE_SIZE = 10
  const downloadTimerRef = useRef(null)
  const bookTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current)
      if (bookTimerRef.current) clearTimeout(bookTimerRef.current)
    }
  }, [])

  const scheduleDownloadFeedbackClear = (ms) => {
    if (downloadTimerRef.current) clearTimeout(downloadTimerRef.current)
    downloadTimerRef.current = setTimeout(() => setDownloadFeedback(null), ms)
  }

  const handleDownloadPdf = async (scan) => {
    const targetScan = scan || selectedScan || latestScan
    if (!targetScan) return
    const scanKey = targetScan.id || 'current'
    await downloadClinicalPdf({
      scan: targetScan,
      patient: user,
      doctor: { full_name: targetScan.doctor_name || doctors[0]?.full_name || 'Attending Clinician' },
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

  // Doctors & Appointment availability state
  const DEFAULT_SLOTS = ['09:00 AM', '10:30 AM', '11:45 AM', '02:00 PM', '03:30 PM', '04:45 PM']
  const [doctors, setDoctors] = useState([])
  const [bookedSlots, setBookedSlots] = useState([])
  const [availableSlots, setAvailableSlots] = useState(DEFAULT_SLOTS)
  const [loadingSlots, setLoadingSlots] = useState(false)

  // Appointments state
  const [appointments, setAppointments] = useState([])
  const [loadingAppts, setLoadingAppts] = useState(false)
  const [showBookModal, setShowBookModal] = useState(false)
  const [bookingAppt, setBookingAppt] = useState(false)
  const [bookSuccessMsg, setBookSuccessMsg] = useState('')
  const [bookErrorMsg, setBookErrorMsg] = useState('')
  const [confirmCancelApptId, setConfirmCancelApptId] = useState(null)
  const [cancellingAppt, setCancellingAppt] = useState(false)
  const [apptActionError, setApptActionError] = useState('')
  const [apptActionSuccess, setApptActionSuccess] = useState('')
  const [newAppt, setNewAppt] = useState({
    doctor_id: '',
    doctor_name: '',
    treatment_type: 'Comprehensive Oral Examination',
    date: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    time_slot: '10:30 AM',
    notes: ''
  })

  // Clinical Report & Cost Estimator Modals
  const [showReportModal, setShowReportModal] = useState(false)
  const [showCostModal, setShowCostModal] = useState(false)

  // Upload new radiograph state
  const [uploadFile, setUploadFile] = useState(null)
  const [uploadPreview, setUploadPreview] = useState(null)
  const [uploadNotes, setUploadNotes] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [uploadSuccess, setUploadSuccess] = useState('')
  const uploadSectionRef = useRef(null)
  const scrollTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
    }
  }, [])

  const handleJumpToUpload = () => {
    setActiveTab('scans')
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
    scrollTimerRef.current = setTimeout(() => {
      uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
  }

  useEffect(() => {
    return () => {
      if (uploadPreview) URL.revokeObjectURL(uploadPreview)
    }
  }, [uploadPreview])

  useEffect(() => {
    const hasModal = Boolean(showBookModal || selectedScan || modalLoading || showCostModal)
    if (!hasModal) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (confirmCancelApptId || showReportModal || showCompareModal || showCopilot || showProfileModal) {
          return
        }
        if (showCostModal) setShowCostModal(false)
        else if (showBookModal) setShowBookModal(false)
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
    showBookModal,
    selectedScan,
    modalLoading,
    showCostModal,
    confirmCancelApptId,
    showReportModal,
    showCompareModal,
    showCopilot,
    showProfileModal
  ])

  const fetchScans = async () => {
    if (!user?.id) return
    setLoading(true)
    setLoadError('')
    try {
      const res = await apiFetch(`/api/scans?patient_id=${user.id}`)
      const data = await safeParseJson(res)
      if (!res.ok) throw new Error(data.error || 'Could not load dental scans.')
      setScans(data.scans || [])
    } catch (err) {
      console.error('Error fetching patient scans:', err)
      setLoadError(err.message || 'Unable to load your dental records.')
    } finally {
      setLoading(false)
    }
  }

  const fetchAppointments = async () => {
    if (!user?.id) return
    setLoadingAppts(true)
    try {
      const res = await apiFetch(`/api/appointments?patient_id=${user.id}`)
      if (res.ok) {
        const data = await safeParseJson(res)
        setAppointments(data.appointments || [])
      }
    } catch (err) {
      console.error('Error fetching patient appointments:', err)
    } finally {
      setLoadingAppts(false)
    }
  }

  const fetchDoctors = async () => {
    try {
      const res = await apiFetch('/api/doctors')
      if (!res.ok) return
      const data = await safeParseJson(res)
      const docs = data.doctors || []
      setDoctors(docs)
      if (docs.length > 0) {
        setNewAppt((prev) => ({
          ...prev,
          doctor_id: prev.doctor_id || docs[0].id,
          doctor_name: prev.doctor_name || formatDoctorName(docs[0].full_name)
        }))
      }
    } catch (err) {
      console.error('Error fetching clinic doctors:', err)
    }
  }

  const fetchAvailability = async (dateVal, doctorIdVal) => {
    if (!dateVal) return
    setLoadingSlots(true)
    try {
      const params = new URLSearchParams({ date: dateVal })
      if (doctorIdVal) params.set('doctor_id', doctorIdVal)
      const res = await apiFetch(`/api/appointments/availability?${params.toString()}`)
      if (res.ok) {
        const data = await safeParseJson(res)
        const booked = data.booked_slots || []
        const avail = data.available_slots || DEFAULT_SLOTS
        setBookedSlots(booked)
        setAvailableSlots(avail)
        setNewAppt((prev) => {
          if (!booked.includes(prev.time_slot)) return prev
          return { ...prev, time_slot: avail[0] || prev.time_slot }
        })
      }
    } catch (err) {
      console.error('Error checking slot availability:', err)
    } finally {
      setLoadingSlots(false)
    }
  }

  useEffect(() => {
    fetchScans()
    fetchAppointments()
    fetchDoctors()
  }, [user])

  useEffect(() => {
    if (showBookModal && newAppt.date) {
      fetchAvailability(newAppt.date, newAppt.doctor_id)
    }
  }, [showBookModal, newAppt.date, newAppt.doctor_id])

  const handleOpenScan = async (scanId) => {
    setModalLoading(true)
    setModalError('')
    setSelectedScan(null)
    try {
      const res = await apiFetch(`/api/scans/${scanId}`)
      const data = await safeParseJson(res)
      if (!res.ok) throw new Error(data.error || 'Unable to load scan detail.')
      setSelectedScan(data.scan)
    } catch (err) {
      setModalError(err.message || 'Error loading scan details.')
    } finally {
      setModalLoading(false)
    }
  }

  const handleBookAppointment = async (e) => {
    e.preventDefault()
    setBookingAppt(true)
    setBookSuccessMsg('')
    setBookErrorMsg('')
    try {
      const selectedDoc = doctors.find((d) => d.id === newAppt.doctor_id) || doctors[0]
      const res = await apiFetch('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          patient_id: user.id,
          patient_name: user.full_name,
          doctor_id: selectedDoc?.id || newAppt.doctor_id || '',
          doctor_name: selectedDoc ? formatDoctorName(selectedDoc.full_name) : newAppt.doctor_name,
          date: newAppt.date,
          time_slot: newAppt.time_slot,
          treatment_type: newAppt.treatment_type,
          notes: newAppt.notes
        })
      })
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || 'Could not book this appointment slot.')
      }
      setBookSuccessMsg('Appointment successfully requested and confirmed!')
      fetchAppointments()
      if (bookTimerRef.current) clearTimeout(bookTimerRef.current)
      bookTimerRef.current = setTimeout(() => {
        setShowBookModal(false)
        setBookSuccessMsg('')
        setActiveTab('appointments')
      }, 1200)
    } catch (err) {
      setBookErrorMsg(err.message || 'Unable to book appointment. Please try a different slot.')
      if (newAppt.date) {
        fetchAvailability(newAppt.date, newAppt.doctor_id)
      }
    } finally {
      setBookingAppt(false)
    }
  }

  const handleCancelAppointment = async (apptId) => {
    setCancellingAppt(true)
    setApptActionError('')
    setApptActionSuccess('')
    try {
      const res = await apiFetch(`/api/appointments/${apptId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' })
      })
      const data = await safeParseJson(res)
      if (!res.ok) throw new Error(data.error || 'Failed to cancel appointment.')
      setConfirmCancelApptId(null)
      setApptActionSuccess('Appointment cancelled cleanly. You can request another slot anytime.')
      fetchAppointments()
    } catch (err) {
      setApptActionError(err.message || 'Could not cancel appointment.')
      setConfirmCancelApptId(null)
    } finally {
      setCancellingAppt(false)
    }
  }

  const handleFileSelect = (file) => {
    if (!file) return
    if (uploadPreview) URL.revokeObjectURL(uploadPreview)
    setUploadFile(file)
    setUploadPreview(URL.createObjectURL(file))
    setUploadError('')
    setUploadSuccess('')
  }

  const handleSubmitScan = async (e) => {
    e.preventDefault()
    if (!uploadFile) return
    setUploading(true)
    setUploadError('')
    setUploadSuccess('')

    try {
      const formData = new FormData()
      formData.append('file', uploadFile)
      formData.append('patient_id', user.id)
      formData.append('notes', uploadNotes.trim() || 'Submitted via Patient Portal for review.')

      const res = await apiFetch('/api/analyze', {
        method: 'POST',
        body: formData
      })
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit radiograph.')
      }

      setUploadSuccess('Radiograph submitted and analyzed! Your dentist has been notified.')
      setUploadFile(null)
      setUploadNotes('')
      if (uploadPreview) URL.revokeObjectURL(uploadPreview)
      setUploadPreview(null)
      fetchScans()
    } catch (err) {
      setUploadError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const latestScan = scans.length > 0 ? scans[0] : null
  const hasScans = Boolean(latestScan)
  const teethMonitored = hasScans ? (latestScan.summary?.teeth_detected ?? 0) : null
  const cariesCount = hasScans ? (latestScan.summary?.caries_assignments ?? 0) : null
  const fillingsCount = hasScans ? (latestScan.summary?.filling_assignments ?? 0) : null
  const restorationsCount = hasScans
    ? ((latestScan.summary?.crown_assignments ?? 0) + (latestScan.summary?.implant_assignments ?? 0))
    : null
  const pagedScans = scans.slice((scanPage - 1) * PAGE_SIZE, scanPage * PAGE_SIZE)
  const pagedAppointments = appointments.slice((apptPage - 1) * PAGE_SIZE, apptPage * PAGE_SIZE)

  return (
    <div className="space-y-8 pb-16 max-w-7xl mx-auto px-6 sm:px-10 lg:px-12">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-emerald-200/90 bg-gradient-to-r from-emerald-50 via-white to-sky-50/50 p-8 sm:p-10 shadow-sm">
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-100/70 px-3.5 py-1 text-xs font-semibold text-emerald-800">
              <Smile size={13} className="text-emerald-600" />
              <span>PERLNEST Patient Health Record</span>
            </div>
            <h1 className="mt-3 text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Hello, {user?.full_name || 'Patient'}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Personal Dental Health Profile • Patient ID: <span className="font-mono text-slate-800">{user?.id?.slice(0, 10)}</span>
              {user?.extra_info?.dob ? ` • DOB: ${user.extra_info.dob}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 shadow-sm"
            >
              <Settings size={14} className="text-slate-500" />
              <span>Profile Settings</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCopilot(true)}
              className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white px-4 py-2.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-50 shadow-sm"
            >
              <Sparkles size={14} className="text-sky-500" />
              <span>Ask AI Assistant</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setBookErrorMsg('')
                setShowBookModal(true)
              }}
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 active:scale-95 shadow-sm"
            >
              <CalendarCheck size={14} className="text-sky-400" />
              <span>Book Appointment</span>
            </button>
            <button
              type="button"
              onClick={handleJumpToUpload}
              className="inline-flex items-center gap-2 rounded-full bg-sky-500 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-400 active:scale-95 shadow-md shadow-sky-500/20"
            >
              <UploadCloud size={14} />
              <span>Submit Radiograph</span>
            </button>
          </div>
        </div>
      </div>

      {loadError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => { fetchScans(); fetchAppointments() }}
            className="rounded-full bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 transition shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Dental Health Summary Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Teeth Monitored</span>
            <Smile size={16} className="text-sky-500" />
          </div>
          <div className="mt-3 text-3xl font-extrabold font-mono text-slate-900">
            {loading ? '—' : hasScans ? <>{teethMonitored} <span className="text-sm font-normal text-slate-400">/ 32</span></> : '—'}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {hasScans ? 'Universal FDI mapped' : 'Awaiting first radiograph'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Caries Status</span>
            <AlertTriangle size={16} className={!hasScans ? 'text-slate-400' : cariesCount > 0 ? 'text-amber-500' : 'text-emerald-500'} />
          </div>
          <div className="mt-3 text-3xl font-extrabold font-mono">
            {loading ? '—' : !hasScans ? (
              <span className="text-slate-400 text-xl">Pending</span>
            ) : cariesCount > 0 ? (
              <span className="text-amber-600">{cariesCount} Alert{cariesCount > 1 ? 's' : ''}</span>
            ) : (
              <span className="text-emerald-600">Clear</span>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {!hasScans ? 'Submit a scan below' : cariesCount > 0 ? 'Requires dentist review' : 'No active decay detected'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Fillings Monitored</span>
            <Sparkles size={16} className="text-sky-500" />
          </div>
          <div className="mt-3 text-3xl font-extrabold font-mono text-sky-600">
            {loading ? '—' : hasScans ? fillingsCount : '—'}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Composite & amalgam</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wider">Crowns & Implants</span>
            <ShieldCheck size={16} className="text-indigo-500" />
          </div>
          <div className="mt-3 text-3xl font-extrabold font-mono text-slate-900">
            {loading ? '—' : hasScans ? restorationsCount : '—'}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">Prosthetic dental fixtures</p>
        </div>
      </div>

      {/* Patient Section Navigation Tabs (Mobile-scrollable) */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('scans')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition shrink-0 ${
            activeTab === 'scans'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FileText size={14} />
          <span>Dental Radiographs & Records ({scans.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('appointments')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition shrink-0 ${
            activeTab === 'appointments'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <CalendarCheck size={14} />
          <span>My Appointments ({appointments.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('estimator')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition shrink-0 ${
            activeTab === 'estimator'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Calculator size={14} />
          <span>Treatment Cost & Insurance Estimator</span>
        </button>
      </div>

      {/* TAB 1: SCANS & RADIOGRAPHS */}
      {activeTab === 'scans' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">My Dental Scan History</h2>
                  <p className="text-xs text-slate-500">Panoramic radiographs and PERLNEST AI diagnostic assessments</p>
                </div>
                <div className="flex items-center gap-2">
                  {scans.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => setShowCompareModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-3.5 py-1 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition shadow-xs"
                      title="Compare baseline vs current scans side-by-side"
                    >
                      <GitCompare size={13} className="text-sky-600" />
                      <span>Compare History</span>
                    </button>
                  )}
                  <span className="rounded-full bg-sky-50 border border-sky-200 px-3 py-1 text-[11px] font-semibold text-sky-700">
                    {scans.length} Record{scans.length !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                {loading ? (
                  <div className="py-12 flex flex-col items-center gap-3 text-xs text-slate-500">
                    <div className="h-6 w-6 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
                    <span>Loading your dental scan archive...</span>
                  </div>
                ) : scans.length === 0 ? (
                  <div className="py-16 text-center text-xs text-slate-500">
                    <Activity size={32} className="mx-auto text-slate-400 mb-2 opacity-50" />
                    <p className="font-semibold text-slate-700">No dental scans on file yet.</p>
                    <p className="mt-1 text-slate-400">Submit a radiograph below to start tracking your oral health.</p>
                  </div>
                ) : (
                  <>
                    {pagedScans.map((scan) => (
                    <div
                      key={scan.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 transition hover:bg-slate-50 hover:border-slate-300"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">
                            Panoramic Dental Radiograph
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            #{scan.id.slice(0, 8)}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <Calendar size={13} className="text-slate-400" />
                            {formatScanDate(scan)}
                          </span>
                          <span>•</span>
                          <span>{scan.summary?.teeth_detected ?? '-'} teeth tracked</span>
                          <span>•</span>
                          {scan.summary?.caries_assignments > 0 ? (
                            <span className="text-rose-600 font-semibold">
                              {scan.summary.caries_assignments} Caries alert
                            </span>
                          ) : (
                            <span className="text-emerald-600 font-semibold">No caries</span>
                          )}
                        </div>

                        {scan.doctor_notes && (
                          <div className="mt-3 rounded-xl bg-white border border-sky-200 p-3.5 text-xs text-slate-700 shadow-xs">
                            <div className="flex items-center gap-1.5 font-bold text-sky-700 mb-1 text-[11px]">
                              <Stethoscope size={13} />
                              <span>Dentist's Remarks:</span>
                            </div>
                            <p className="italic text-slate-600">{scan.doctor_notes}</p>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 sm:self-center">
                        <button
                          onClick={() => handleOpenScan(scan.id)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 shadow-sm"
                        >
                          <Eye size={14} className="text-sky-500" />
                          <span>View Radiograph</span>
                        </button>
                      </div>
                    </div>
                  ))}
                    <PaginationBar
                      page={scanPage}
                      totalItems={scans.length}
                      pageSize={PAGE_SIZE}
                      onPageChange={setScanPage}
                      itemLabel="scans"
                    />
                  </>
                )}
              </div>
            </div>

            {/* Upload New Scan Section */}
            <div ref={uploadSectionRef} id="upload-section" className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Submit New Radiograph</h2>
                  <p className="text-xs text-slate-500">Upload a panoramic X-ray (OPG) for PERLNEST AI tooth mapping and doctor evaluation</p>
                </div>
                <Link
                  to="/studio"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700 shrink-0"
                >
                  <span>Full AI Studio</span>
                  <ArrowRight size={13} />
                </Link>
              </div>

              {uploadError && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  {uploadError}
                </div>
              )}

              {uploadSuccess && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 flex items-center gap-2">
                  <CheckCircle2 size={16} className="shrink-0" />
                  <span>{uploadSuccess}</span>
                </div>
              )}

              <form onSubmit={handleSubmitScan} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Symptoms or Questions for Your Dentist (Optional):
                  </label>
                  <textarea
                    rows={2}
                    value={uploadNotes}
                    onChange={(e) => setUploadNotes(e.target.value)}
                    placeholder="e.g. Cold sensitivity near lower left molar or routine yearly checkup..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                  />
                </div>
                {!uploadPreview ? (
                  <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-10 text-center cursor-pointer transition hover:border-sky-400 hover:bg-sky-50/40">
                    <UploadCloud size={40} className="text-sky-500 mb-2" />
                    <span className="text-xs font-bold text-slate-800">
                      Click to select panoramic X-ray or drag & drop
                    </span>
                    <span className="text-[11px] text-slate-400 mt-1">
                      Supports JPG or PNG format (max 20 MB)
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      onChange={(e) => {
                        handleFileSelect(e.target.files?.[0])
                        e.target.value = ''
                      }}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="relative rounded-2xl border border-slate-800 bg-black p-3">
                    <button
                      type="button"
                      onClick={() => {
                        setUploadFile(null)
                        if (uploadPreview) URL.revokeObjectURL(uploadPreview)
                        setUploadPreview(null)
                      }}
                      className="absolute top-4 right-4 rounded-full bg-black/80 p-1.5 text-white hover:bg-black"
                    >
                      <X size={16} />
                    </button>
                    <img
                      src={uploadPreview}
                      alt="Upload Preview"
                      className="max-h-64 mx-auto object-contain rounded-lg"
                    />
                    <div className="p-2 text-center text-xs text-slate-400 font-mono">
                      {uploadFile?.name} ({(uploadFile?.size / 1024 / 1024).toFixed(2)} MB)
                    </div>
                  </div>
                )}

                {uploadFile && (
                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={uploading}
                      className="inline-flex items-center gap-2 rounded-full bg-sky-500 px-6 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-400 disabled:opacity-50 shadow-md shadow-sky-500/20"
                    >
                      {uploading ? (
                        <>
                          <Activity className="animate-spin" size={15} />
                          <span>Analyzing & Saving to Health Record...</span>
                        </>
                      ) : (
                        <>
                          <UploadCloud size={15} />
                          <span>Submit for Clinical Review</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>

          {/* Right Column: Health Guidance */}
          <div className="space-y-6">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Stethoscope size={16} className="text-sky-500" />
                <span>Oral Health Guidance</span>
              </h3>

              <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="font-bold text-slate-900 mb-1">Decay Prevention</div>
                  <p className="text-slate-500 text-[11px]">
                    Floss daily and brush twice daily with fluoride toothpaste to prevent interproximal caries from forming between adjacent teeth.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="font-bold text-slate-900 mb-1">Restoration Care</div>
                  <p className="text-slate-500 text-[11px]">
                    Composite and amalgam restorations should be examined annually for marginal breakdown or recurrent decay.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="font-bold text-slate-900 mb-1">Routine Radiography</div>
                  <p className="text-slate-500 text-[11px]">
                    Orthopantomograms (panoramic X-rays) provide complete visualization of jawbone anatomy, impactions, and root structures.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-sky-200 bg-sky-50/60 p-6 text-xs text-slate-700 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sky-800">
                <Info size={15} />
                <span>PERLNEST AI Clinical Advisory</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                All AI findings are computed by dental neural networks for pre-clinical screening. Your licensed dentist reviews all radiographs before finalizing diagnoses and treatment plans.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: APPOINTMENTS & VISITS */}
      {activeTab === 'appointments' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Scheduled Dental Visits</h2>
                <p className="text-xs text-slate-500">Upcoming clinical examinations, fillings, cleanings, and consultations</p>
              </div>

              <button
                type="button"
                onClick={() => setShowBookModal(true)}
                className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition shadow-xs self-start"
              >
                <Plus size={14} />
                <span>Request New Appointment</span>
              </button>
            </div>

            <div className="mt-6 space-y-3">
              {apptActionSuccess && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                    <span>{apptActionSuccess}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setApptActionSuccess('')}
                    className="text-emerald-700 hover:text-emerald-900"
                    aria-label="Dismiss message"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}
              {apptActionError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                  {apptActionError}
                </div>
              )}
              {loadingAppts ? (
                <div className="py-12 flex flex-col items-center gap-3 text-xs text-slate-500">
                  <div className="h-6 w-6 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
                  <span>Loading your scheduled appointments...</span>
                </div>
              ) : appointments.length === 0 ? (
                <div className="py-16 text-center text-xs text-slate-500">
                  <CalendarCheck size={36} className="mx-auto text-slate-300 mb-2" />
                  <p className="font-semibold text-slate-700">No scheduled visits on calendar.</p>
                  <p className="mt-1 text-slate-400">Click "Request New Appointment" above to book a visit with a clinic dentist.</p>
                </div>
                ) : (
                <>
                {pagedAppointments.map((appt) => (
                  <div
                    key={appt.id}
                    className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 transition flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{appt.treatment_type}</span>
                        <span
                          className={`text-[10px] font-mono uppercase font-bold px-2.5 py-0.5 rounded-full border ${
                            appt.status === 'confirmed'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : appt.status === 'completed'
                              ? 'bg-slate-100 text-slate-600 border-slate-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {appt.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1 text-slate-700 font-semibold">
                          <Calendar size={13} className="text-sky-500" />
                          {appt.date}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1 font-mono text-slate-700">
                          <Clock size={13} className="text-sky-500" />
                          {appt.time_slot}
                        </span>
                        <span>•</span>
                        <span>{appt.doctor_name || doctors[0]?.full_name || 'Attending Clinician'}</span>
                      </div>
                      {appt.notes && (
                        <p className="text-[11px] text-slate-600 italic mt-1">Note: "{appt.notes}"</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {appt.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelApptId(appt.id)}
                          className="px-3 py-1.5 rounded-full border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 text-xs font-semibold transition"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                <PaginationBar
                  page={apptPage}
                  totalItems={appointments.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setApptPage}
                  itemLabel="appointments"
                />
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TREATMENT COST & INSURANCE ESTIMATOR */}
      {activeTab === 'estimator' && (
        <TreatmentCostEstimator
          findings={latestScan}
          patientName={user?.full_name}
        />
      )}

      {/* Interactive Book Appointment Modal */}
      {showBookModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setShowBookModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Request Dental Appointment"
        >
          <div
            className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <span className="text-[11px] font-bold text-sky-600 uppercase tracking-wider font-mono">
                  Online Scheduling
                </span>
                <h3 className="text-xl font-bold text-slate-900">Request Dental Appointment</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBookModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X size={18} />
              </button>
            </div>

            {bookErrorMsg && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {bookErrorMsg}
              </div>
            )}

            {bookSuccessMsg ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 size={40} className="mx-auto text-emerald-500" />
                <div className="text-base font-bold text-slate-900">{bookSuccessMsg}</div>
                <p className="text-xs text-slate-500">Redirecting to your appointments schedule…</p>
              </div>
            ) : (
              <form onSubmit={handleBookAppointment} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Treatment Reason / Care Type:
                  </label>
                  <select
                    value={newAppt.treatment_type}
                    onChange={(e) => setNewAppt({ ...newAppt, treatment_type: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 px-3 text-xs text-slate-800 focus:outline-none focus:border-sky-500"
                  >
                    <option value="Comprehensive Oral Examination">Comprehensive Oral Examination</option>
                    <option value="Composite Restoration (Caries Repair)">Composite Restoration (Caries Repair)</option>
                    <option value="Adult Dental Prophylaxis (Cleaning)">Adult Dental Prophylaxis (Cleaning)</option>
                    <option value="Crown / Restorative Consultation">Crown / Restorative Consultation</option>
                    <option value="Tooth Pain / Sensitivity Check">Tooth Pain / Sensitivity Check</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Preferred Date:</label>
                    <input
                      type="date"
                      required
                      value={newAppt.date}
                      onChange={(e) => setNewAppt({ ...newAppt, date: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2 px-3 text-xs text-slate-800 focus:outline-none focus:border-sky-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Time Window {loadingSlots ? '(Checking...)' : ''}:
                    </label>
                    <select
                      value={newAppt.time_slot}
                      onChange={(e) => setNewAppt({ ...newAppt, time_slot: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2 px-3 text-xs text-slate-800 focus:outline-none focus:border-sky-500 font-mono"
                    >
                      {DEFAULT_SLOTS.map((slot) => {
                        const isBooked = bookedSlots.includes(slot)
                        return (
                          <option key={slot} value={slot} disabled={isBooked}>
                            {isBooked ? `${slot} (Booked)` : slot}
                          </option>
                        )
                      })}
                    </select>
                    {availableSlots.length === 0 && (
                      <p className="mt-1 text-[10px] font-medium text-rose-600">
                        All slots on {newAppt.date} are booked. Please choose another date or clinician.
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Attending Clinician:
                  </label>
                  {doctors.length > 0 ? (
                    <select
                      value={newAppt.doctor_id}
                      onChange={(e) => {
                        const chosen = doctors.find((d) => d.id === e.target.value)
                        setNewAppt({
                          ...newAppt,
                          doctor_id: e.target.value,
                          doctor_name: chosen ? formatDoctorName(chosen.full_name) : ''
                        })
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2 px-3 text-xs text-slate-800 focus:outline-none focus:border-sky-500 font-medium"
                    >
                      {doctors.map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {formatDoctorName(doc.full_name)}
                          {doc.extra_info?.specialty ? ` — ${doc.extra_info.specialty}` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600 font-medium">
                      Clinic clinician will be assigned automatically upon confirmation.
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Symptoms or Notes for the Doctor:
                  </label>
                  <textarea
                    rows={2}
                    value={newAppt.notes}
                    onChange={(e) => setNewAppt({ ...newAppt, notes: e.target.value })}
                    placeholder="e.g. Mild sensitivity when drinking cold water on lower right side..."
                    className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBookModal(false)}
                    className="px-4 py-2 rounded-full border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={bookingAppt || availableSlots.length === 0}
                    className="px-5 py-2 rounded-full bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 transition disabled:opacity-50"
                  >
                    {bookingAppt ? 'Confirming...' : 'Confirm Appointment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Scan Loading Overlay */}
      {modalLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs">
          <div className="rounded-3xl bg-white p-8 shadow-2xl border border-slate-200 flex flex-col items-center gap-3 text-xs text-slate-600">
            <div className="h-8 w-8 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
            <span className="font-semibold text-slate-800">Loading your radiograph & diagnostic findings...</span>
          </div>
        </div>
      )}

      {modalError && !selectedScan && (
        <div className="fixed bottom-6 right-6 z-50 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 shadow-lg flex items-center gap-3">
          <span>{modalError}</span>
          <button type="button" onClick={() => setModalError('')} className="text-rose-500 hover:text-rose-700">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Patient Radiograph Modal */}
      {selectedScan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto"
          onClick={() => setSelectedScan(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Radiograph Detail"
        >
          <div
            className="relative w-full max-w-4xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-600">
                  PERLNEST Radiograph Detail
                </div>
                <h3 className="text-xl font-bold text-slate-900">
                  Recorded on {formatScanDate(selectedScan)}
                </h3>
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
                  <span>Ask AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(selectedScan)}
                  disabled={downloadingScanId === (selectedScan.id || 'current')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#102B38] to-[#1EB3E8] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-95 transition shadow-xs disabled:opacity-50"
                  title="Direct 1-Click Download of your clinical PDF report"
                >
                  {downloadingScanId === (selectedScan.id || 'current') ? (
                    <div className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  ) : (
                    <Download size={13} />
                  )}
                  <span>{downloadingScanId === (selectedScan.id || 'current') ? 'Generating PDF...' : 'Download PDF'}</span>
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
                  onClick={() => setSelectedScan(null)}
                  className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="mt-6 space-y-6">
              {/* Patient Education Mode vs Clinical Odontogram Toggle */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-2 bg-slate-100 rounded-2xl">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPatientEducationMode(false)}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold transition ${
                      !patientEducationMode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Stethoscope size={13} className="text-sky-600" />
                    <span>Clinical Odontogram</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPatientEducationMode(true)}
                    className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold transition ${
                      patientEducationMode
                        ? 'bg-[#1EB3E8] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Info size={13} />
                    <span>Patient Education Guide</span>
                  </button>
                </div>
                {patientEducationMode && (
                  <span className="text-[11px] font-semibold text-sky-800 px-3 hidden sm:inline">
                    Plain-English Diagnostic Translation Active
                  </span>
                )}
              </div>

              {/* Patient Education Wellness Score & Plain-English Explanations */}
              {patientEducationMode && (
                <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-sky-200/80">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-rose-500 border border-rose-100 shadow-xs">
                        <Heart size={20} className="text-rose-500" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 font-mono">
                          Oral Wellness Assessment
                        </span>
                        <div className="text-base font-extrabold text-slate-900">
                          Dental Health Index: {Math.max(65, 100 - (selectedScan.summary?.caries_assignments || 0) * 12)} / 100
                        </div>
                      </div>
                    </div>

                    <div className="sm:text-right">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                        (selectedScan.summary?.caries_assignments || 0) === 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : (selectedScan.summary?.caries_assignments || 0) === 1
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}>
                        {(selectedScan.summary?.caries_assignments || 0) === 0
                          ? 'Excellent Margins • Routine Prophylaxis'
                          : (selectedScan.summary?.caries_assignments || 0) === 1
                          ? 'Single Surface Attention Needed'
                          : 'Restorative Care Indicated'}
                      </span>
                    </div>
                  </div>

                  {/* Plain-English Action Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {(selectedScan.summary?.caries_assignments || 0) > 0 ? (
                      <div className="p-3.5 rounded-xl bg-white border border-rose-200 space-y-1">
                        <span className="font-bold text-rose-700 flex items-center gap-1.5">
                          <AlertTriangle size={13} />
                          Active Tooth Demineralization (Decay)
                        </span>
                        <p className="text-slate-600 leading-relaxed text-[11px]">
                          PERLNEST AI identified {selectedScan.summary.caries_assignments} area(s) of early enamel decay. Treating with a tooth-colored composite filling now prevents sensitivity and protects inner nerves.
                        </p>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-white border border-emerald-200 space-y-1">
                        <span className="font-bold text-emerald-700 flex items-center gap-1.5">
                          <CheckCircle2 size={13} />
                          Sound Enamel Margins
                        </span>
                        <p className="text-slate-600 leading-relaxed text-[11px]">
                          No active carious decay detected across all mapped teeth. Your enamel structure is intact and healthy!
                        </p>
                      </div>
                    )}

                    <div className="p-3.5 rounded-xl bg-white border border-sky-200 space-y-1">
                      <span className="font-bold text-sky-700 flex items-center gap-1.5">
                        <Sparkles size={13} />
                        Existing Dental Work Surveillance
                      </span>
                      <p className="text-slate-600 leading-relaxed text-[11px]">
                        {selectedScan.summary?.filling_assignments || 0} filling(s) and {(selectedScan.summary?.crown_assignments || 0) + (selectedScan.summary?.implant_assignments || 0)} crown/implant fixture(s) cataloged and verified stable.
                      </p>
                    </div>
                  </div>
                </div>
              )}
              {/* Radiograph Image Display */}
              {formatScanImageSrc(selectedScan.annotated_image || selectedScan.original_image) && (
                <div className="overflow-hidden rounded-2xl border border-slate-800 bg-black">
                  <div className="bg-slate-900 px-4 py-2 text-xs font-medium text-slate-400 flex items-center justify-between">
                    <span>AI Annotated Radiograph</span>
                    <span className="text-[10px] text-cyan-400 font-mono">FDI Notation</span>
                  </div>
                  <img
                    src={formatScanImageSrc(selectedScan.annotated_image || selectedScan.original_image)}
                    alt="Dental Scan"
                    className="w-full max-h-[420px] object-contain mx-auto"
                  />
                </div>
              )}

              {/* Summary KPIs */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                  <div className="text-xs text-slate-500">Teeth Detected</div>
                  <div className="text-2xl font-extrabold font-mono text-slate-900 mt-1">
                    {selectedScan.summary?.teeth_detected ?? 0}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                  <div className="text-xs text-slate-500">Caries Areas</div>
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
                  <div className="text-xs text-slate-500">Crowns / Implants</div>
                  <div className="text-2xl font-extrabold font-mono text-slate-800 mt-1">
                    {(selectedScan.summary?.crown_assignments ?? 0) + (selectedScan.summary?.implant_assignments ?? 0)}
                  </div>
                </div>
              </div>

              {/* Tooth-by-Tooth FDI Findings Ledger */}
              {Array.isArray(selectedScan.rows) && selectedScan.rows.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <Layers size={14} className="text-sky-500" />
                      <span>Tooth-by-Tooth FDI Chart ({selectedScan.rows.length} Teeth)</span>
                    </h4>
                  </div>
                  <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 text-xs">
                    {selectedScan.rows.map((row, idx) => (
                      <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-sky-700 shrink-0">
                            FDI {row.FDI || row.tooth_id || row.Tooth || idx + 1}
                          </span>
                          {(row.Confidence != null || row.confidence != null) && (
                            <span className="text-[10px] font-mono text-slate-400">
                              {(Number(row.Confidence ?? row.confidence) * 100).toFixed(0)}% conf
                            </span>
                          )}
                        </div>
                        <div className="shrink-0">
                          {renderFindingBadge(getRowFinding(row))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Toolbar Inside Modal */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-sky-50 border border-sky-100">
                <div className="text-xs text-sky-900 font-medium">
                  Chairside Clinical Tools for this scan:
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCostModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-50 transition"
                  >
                    <Calculator size={13} className="text-sky-600" />
                    <span>Cost & Insurance Breakdown</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadPdf(selectedScan)}
                    disabled={downloadingScanId === (selectedScan.id || 'current')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition disabled:opacity-50"
                    title="Direct download of clinical diagnostic report"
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
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <FileText size={13} />
                    <span>Report Preview</span>
                  </button>
                </div>
              </div>

              {/* Patient Submitted Symptoms/Notes */}
              {selectedScan.patient_notes && (
                <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 space-y-1">
                  <div className="text-[11px] font-bold text-sky-800 uppercase tracking-wider">
                    Your Submitted Symptoms / Questions
                  </div>
                  <p className="text-xs text-slate-700 italic">
                    "{selectedScan.patient_notes}"
                  </p>
                </div>
              )}

              {/* Doctor Clinical Notes Card */}
              {selectedScan.doctor_notes ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-emerald-800 text-xs uppercase tracking-wider">
                    <CheckCircle2 size={16} />
                    <span>Doctor's Assessment & Recommendations</span>
                  </div>
                  <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                    {selectedScan.doctor_notes}
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500 flex items-center gap-3">
                  <Clock size={16} className="text-amber-500 shrink-0" />
                  <span>Your dentist has not added specific clinical remarks to this scan yet.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clinical PDF Report Modal */}
      <ClinicalReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        scan={selectedScan || latestScan}
        patient={user}
        doctor={{ full_name: (selectedScan || latestScan)?.doctor_name || doctors[0]?.full_name || 'Attending Clinician' }}
      />

      {/* Treatment Cost Estimator Modal (If toggled from scan) */}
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
              findings={selectedScan || latestScan}
              patientName={user?.full_name}
              onClose={() => setShowCostModal(false)}
            />
          </div>
        </div>
      )}

      {/* Longitudinal Radiograph Comparison Modal */}
      <ScanComparisonModal
        isOpen={showCompareModal}
        onClose={() => setShowCompareModal(false)}
        scans={scans}
        patientName={user?.full_name || 'Patient'}
      />

      {/* Patient AI Copilot Drawer */}
      <CopilotDrawer
        isOpen={showCopilot}
        onClose={() => setShowCopilot(false)}
        role="patient"
        scan={selectedScan || latestScan}
      />

      {/* Cancel Appointment Confirmation */}
      <ConfirmModal
        isOpen={Boolean(confirmCancelApptId)}
        onClose={() => setConfirmCancelApptId(null)}
        onConfirm={() => confirmCancelApptId && handleCancelAppointment(confirmCancelApptId)}
        title="Cancel Dental Appointment"
        message="Are you sure you want to cancel your scheduled visit? You can always book another time slot afterward."
        confirmText="Cancel Visit"
        cancelText="Keep Visit"
        loading={cancellingAppt}
      />

      {/* Profile & Password Settings Modal */}
      <ProfileSettingsModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />
    </div>
  )
}
