import React, { useEffect, useState, useMemo, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  UploadCloud,
  Search,
  Sparkles,
  AlertCircle,
  Stethoscope,
  Smile,
  Save,
  Check,
  ScanLine,
  Sliders,
  Database,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  X,
  Printer,
  Calculator,
  FileText
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import MedicalImageViewer from './MedicalImageViewer'
import AnalysisSummaryGrid from './AnalysisSummaryGrid'
import FindingsDataTable from './FindingsDataTable'
import ClinicalReportModal from './ClinicalReportModal'
import TreatmentCostEstimator from './TreatmentCostEstimator'
import DentalArch3D from './DentalArch3D'
import FdiGridMap from './FdiGridMap'
import CopilotDrawer from './CopilotDrawer'
import { apiFetch, safeParseJson } from '../utils/apiClient'
import { normalizeFdi } from '../utils/findingUtils'

const emptySummary = {
  teeth_detected: 0,
  caries_assignments: 0,
  implant_assignments: 0,
  filling_assignments: 0,
  composite_assignments: 0,
  amalgam_assignments: 0,
  crown_assignments: 0,
}

function ConfidenceSliders({ conf, setConf }) {
  const sliders = [
    { key: 'model1_conf', label: 'Model 1: Tooth Detection (FDI)' },
    { key: 'model2_conf', label: 'Model 2: Caries Segmentation' },
    { key: 'model3_conf', label: 'Model 3: Findings Segmentation' },
  ]
  return (
    <div className="space-y-3">
      {sliders.map(({ key, label }) => (
        <div key={key}>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-slate-600 text-[11px] font-medium">{label}</span>
            <span className="font-mono text-sky-600 font-bold text-xs">
              {conf[key].toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="0.05"
            max="0.95"
            step="0.05"
            value={conf[key]}
            onChange={(e) =>
              setConf((prev) => ({ ...prev, [key]: Number(e.target.value) }))
            }
            className="w-full accent-sky-500 cursor-pointer"
          />
        </div>
      ))}
    </div>
  )
}

export default function AnalysisPage({ isApiOnline }) {
  const { user } = useAuth()
  const location = useLocation()
  const params = useMemo(() => new URLSearchParams(location.search), [location.search])
  const initialPatientId = params.get('patient_id') || (user?.role === 'patient' ? user.id : '')

  const [selectedPatientId, setSelectedPatientId] = useState(initialPatientId)
  const [patients, setPatients] = useState([])
  const [clinicalNotes, setClinicalNotes] = useState('')
  const [saveStatus, setSaveStatus] = useState(null) // { type: 'success' | 'error', text: string }
  const [savingRecord, setSavingRecord] = useState(false)

  const [file, setFile] = useState(null)
  const [filePreview, setFilePreview] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dragActive, setDragActive] = useState(false)

  // Confidence slider parameters
  const [conf, setConf] = useState({
    model1_conf: 0.25,
    model2_conf: 0.25,
    model3_conf: 0.50,
  })
  const [lastAnalyzedConf, setLastAnalyzedConf] = useState(null)
  const [showAdvancedSliders, setShowAdvancedSliders] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)
  const [showCostEstimator, setShowCostEstimator] = useState(false)
  const [showCopilot, setShowCopilot] = useState(false)
  const [canvasMode, setCanvasMode] = useState('viewer') // 'viewer' | 'arch3d' | 'fdimap'
  const [selectedFdiTooth, setSelectedFdiTooth] = useState(null)

  const fileInputRef = useRef(null)

  const portalPath = user?.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard'
  const activePatientRecord = patients.find((p) => p.id === selectedPatientId)
  const activePatientName =
    user?.role === 'doctor'
      ? (activePatientRecord?.full_name || params.get('patient_name') || '')
      : (user?.full_name || '')
  const isConfDirty =
    Boolean(result && lastAnalyzedConf) &&
    (conf.model1_conf !== lastAnalyzedConf.model1_conf ||
      conf.model2_conf !== lastAnalyzedConf.model2_conf ||
      conf.model3_conf !== lastAnalyzedConf.model3_conf)

  useEffect(() => {
    if (!showCostEstimator) return
    const onKey = (e) => {
      if (e.key === 'Escape') setShowCostEstimator(false)
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [showCostEstimator])

  // Sync URL ?patient_id= updates
  useEffect(() => {
    const pid = params.get('patient_id')
    if (pid) {
      setSelectedPatientId(pid)
    } else if (user?.role === 'patient' && user?.id) {
      setSelectedPatientId(user.id)
    }
  }, [params, user])

  // Revoke blob preview URLs on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      if (filePreview) URL.revokeObjectURL(filePreview)
    }
  }, [filePreview])

  // Load patients if doctor
  useEffect(() => {
    if (user?.role === 'doctor') {
      apiFetch('/api/patients')
        .then((res) => (res.ok ? safeParseJson(res) : { patients: [] }))
        .then((data) => setPatients(data.patients || []))
        .catch((err) => console.error('Could not load patients:', err))
    }
  }, [user])

  const handleFileSelect = (picked) => {
    if (!picked) return
    if (!['image/jpeg', 'image/png'].includes(picked.type)) {
      setError('Unsupported file type. Please upload a JPG or PNG radiograph.')
      return
    }
    if (picked.size > 20 * 1024 * 1024) {
      setError('File exceeds 20 MB upload limit.')
      return
    }

    if (filePreview) URL.revokeObjectURL(filePreview)
    setFile(picked)
    setFilePreview(URL.createObjectURL(picked))
    setResult(null)
    setSelectedFdiTooth(null)
    setError('')
    setSaveStatus(null)
  }

  const handleRemoveFile = () => {
    setFile(null)
    if (filePreview) URL.revokeObjectURL(filePreview)
    setFilePreview(null)
    setResult(null)
    setSelectedFdiTooth(null)
    setError('')
    setSaveStatus(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Load sample demo image with 1 click
  const handleLoadSample = async () => {
    try {
      const res = await fetch('/sample_xray.jpg')
      if (!res.ok) throw new Error('Could not fetch sample')
      const blob = await res.blob()
      const sampleFile = new File([blob], 'demo_panoramic_opg.jpg', { type: 'image/jpeg' })
      handleFileSelect(sampleFile)
    } catch {
      setError('Demo sample radiograph is unavailable.')
    }
  }

  async function handleRunAnalysis() {
    if (!file) return
    setBusy(true)
    setError('')
    setSaveStatus(null)

    try {
      const body = new FormData()
      body.append('file', file)
      body.append('model1_conf', String(conf.model1_conf))
      body.append('model2_conf', String(conf.model2_conf))
      body.append('model3_conf', String(conf.model3_conf))

      const targetPatientId = user?.role === 'doctor' ? selectedPatientId : user?.id
      if (targetPatientId) {
        body.append('patient_id', targetPatientId)
      }
      if (clinicalNotes) {
        body.append('notes', clinicalNotes)
      }

      const response = await apiFetch('/api/analyze', {
        method: 'POST',
        body,
      })

      const data = await safeParseJson(response)
      if (!response.ok) {
        throw new Error(data.error || `Analysis request failed (HTTP ${response.status})`)
      }

      const normalizedResult = data.saved_scan_id ? { ...data, id: data.saved_scan_id } : data
      setResult(normalizedResult)
      setLastAnalyzedConf({ ...conf })
      if (data.saved_scan_id) {
        setSaveStatus({
          type: 'success',
          text: `Scan analyzed & saved to patient record (#${data.saved_scan_id.slice(0, 8)})`
        })
      }
    } catch (err) {
      setError(
        err?.message || 'Inference request failed. Confirm the Flask API server is active at http://127.0.0.1:5000.'
      )
    } finally {
      setBusy(false)
    }
  }

  const handleSaveToRecord = async () => {
    if (!result) {
      setError('Run radiograph analysis first before saving to electronic record.')
      return
    }
    const targetPatientId = user?.role === 'doctor' ? selectedPatientId : user?.id
    if (!targetPatientId) {
      setError('Please select an active patient from the dropdown list before saving to clinical records.')
      return
    }

    setSavingRecord(true)
    setSaveStatus(null)
    try {
      // If already auto-saved during inference, update notes cleanly instead of creating duplicate scan
      if (result.saved_scan_id || result.id) {
        const scanId = result.id || result.saved_scan_id
        if (user?.role === 'doctor') {
          const res = await apiFetch(`/api/scans/${scanId}/notes`, {
            method: 'POST',
            body: JSON.stringify({ notes: clinicalNotes })
          })
          const data = await safeParseJson(res)
          if (!res.ok) throw new Error(data.error || 'Failed to update notes')
          setResult((prev) => ({ ...prev, doctor_notes: clinicalNotes }))
          setSaveStatus({ type: 'success', text: `Clinical notes synced to scan #${scanId.slice(0, 8)}` })
        } else {
          setSaveStatus({ type: 'success', text: `Scan already archived (#${scanId.slice(0, 8)})` })
        }
        return
      }

      const res = await apiFetch('/api/scans/save', {
        method: 'POST',
        body: JSON.stringify({
          patient_id: targetPatientId,
          annotated_image: result.annotated_image,
          original_image: result.original_image,
          summary: result.summary,
          rows: result.rows,
          columns: result.columns,
          notes: clinicalNotes,
          doctor_notes: user?.role === 'doctor' ? clinicalNotes : ''
        })
      })
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || 'Server error while saving scan')
      }
      setResult((prev) => ({ ...prev, id: data.scan.id, saved_scan_id: data.scan.id }))
      setSaveStatus({
        type: 'success',
        text: user?.role === 'doctor'
          ? `Scan saved to patient electronic record! (#${data.scan.id.slice(0, 8)})`
          : `Scan saved to your dental health archive! Ready for your dentist to review.`
      })
    } catch (err) {
      setSaveStatus({ type: 'error', text: err.message || 'Error saving scan to record.' })
    } finally {
      setSavingRecord(false)
    }
  }

  // Export handlers
  const downloadFile = (blob, filename) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  const handleDownloadAnnotated = () => {
    if (!result?.annotated_image) return
    const bytes = Uint8Array.from(atob(result.annotated_image), (c) => c.charCodeAt(0))
    downloadFile(new Blob([bytes], { type: 'image/png' }), 'perlnest-annotated-radiograph.png')
  }

  const handleExportCsv = () => {
    const rows = result?.rows || []
    if (rows.length === 0) return
    const columns = Object.keys(rows[0])
    const csvContent = [
      columns.join(','),
      ...rows.map((row) =>
        columns
          .map((col) => {
            const val = row[col] ?? ''
            return `"${String(val).replaceAll('"', '""')}"`
          })
          .join(',')
      ),
    ].join('\r\n')

    downloadFile(
      new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' }),
      'perlnest-toothwise-findings.csv'
    )
  }

  return (
    <div className="py-8 px-6 sm:px-10 lg:px-12 max-w-7xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            {user && (
              <Link
                to={portalPath}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-0.5 text-xs font-semibold text-slate-600 hover:border-sky-300 hover:text-sky-700 transition shadow-2xs"
              >
                <ArrowLeft size={12} />
                <span>{user.role === 'doctor' ? 'Doctor Portal' : 'Patient Portal'}</span>
              </Link>
            )}
            <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-3 py-0.5 text-xs font-semibold text-sky-700">
              <ScanLine size={13} className="text-sky-500" />
              <span>Chairside AI Studio</span>
            </div>
            {user?.role === 'doctor' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100/70 border border-sky-300 px-3 py-0.5 text-xs font-semibold text-sky-800 shadow-xs">
                <Stethoscope size={13} className="text-sky-600" />
                <span>Doctor Mode ({user.full_name})</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-semibold text-emerald-800 shadow-xs">
                <Smile size={13} className="text-emerald-600" />
                <span>Patient Mode ({user?.full_name || 'Personal Scan'})</span>
              </span>
            )}
            {user?.role === 'doctor' && activePatientName && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-xs font-semibold text-emerald-800">
                <span>Active Patient: {activePatientName}</span>
              </span>
            )}
          </div>
          <h1 className="text-3xl font-extrabold uppercase tracking-tight text-slate-900">
            Panoramic Radiograph Analysis
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            {user?.role === 'doctor'
              ? 'Clinical deep learning workstation with custom inference threshold tuning, patient EHR linkage, and pathology export.'
              : 'Secure personal dental AI analysis. Detect tooth numbers, identify potential decay areas, and submit scans for doctor evaluation.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {result && (
            <>
              <button
                type="button"
                onClick={() => setShowCopilot(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition shadow-sm"
              >
                <Sparkles size={13} className="text-sky-600" />
                <span>Ask AI Copilot</span>
              </button>
              <button
                type="button"
                onClick={() => setShowReportModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition shadow-sm"
              >
                <Printer size={13} />
                <span>Clinical PDF Report</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCostEstimator((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition shadow-sm"
              >
                <Calculator size={13} className="text-sky-600" />
                <span>{showCostEstimator ? 'Hide Cost Estimator' : 'Treatment Cost & Insurance'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-sm"
          >
            <Sparkles size={14} className="text-sky-500" />
            <span>Load Demo OPG Radiograph</span>
          </button>
        </div>
      </div>

      {!isApiOnline && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-5 py-3.5 text-xs text-amber-900 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle size={16} className="text-amber-600 shrink-0" />
            <span>
              <strong>Backend Clinical Server Unreachable:</strong> Confirm the Flask AI service is running on <code className="font-mono">http://127.0.0.1:5000</code> before running analysis.
            </span>
          </div>
        </div>
      )}

      {/* Main Grid: Left Controls (Upload & Inference Parameters) + Right Medical Viewer */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Left Column (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Ingestion Dropzone Card */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                1. Radiograph Ingestion
              </h3>
              <span className="text-[10px] text-slate-400 font-mono">Max 20MB</span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragActive(true)
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragActive(false)
                handleFileSelect(e.dataTransfer.files?.[0])
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
                dragActive
                  ? 'border-sky-500 bg-sky-50/50'
                  : 'border-slate-200 bg-slate-50/80 hover:border-sky-400 hover:bg-sky-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,.jpg,.jpeg,.png"
                className="hidden"
                onChange={(e) => {
                  handleFileSelect(e.target.files?.[0])
                  e.target.value = ''
                }}
              />

              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-sky-500 border border-slate-200 shadow-sm mb-3">
                <UploadCloud size={22} />
              </div>

              <div className="text-xs font-bold text-slate-800">
                {file ? file.name : 'Drop a panoramic X-ray here'}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                {file
                  ? `${(file.size / 1024 / 1024).toFixed(2)} MB • Click to replace`
                  : 'Supported formats: JPG, JPEG, PNG'}
              </p>

              <button
                type="button"
                className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition"
              >
                <Search size={13} className="text-slate-400" />
                <span>Browse Files</span>
              </button>
            </div>

            {/* Selected File Details */}
            {file && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {filePreview && (
                    <img
                      src={filePreview}
                      alt="Thumbnail"
                      className="h-9 w-12 object-cover rounded-lg border border-slate-200"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 truncate">{file.name}</div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveFile}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                  title="Remove Selected Image"
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-5 text-rose-700 flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-500" />
                <div>{error}</div>
              </div>
            )}
          </div>

          {/* 2. Model Inference Thresholds & Run Analysis Card */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                <Sliders size={14} className="text-slate-500" />
                <span>2. Calibrate & Run AI Analysis</span>
              </h3>
              {user?.role === 'doctor' && (
                <span className="text-[10px] font-mono font-semibold text-sky-600 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full">
                  Doctor Tuning
                </span>
              )}
            </div>

            {user?.role === 'doctor' ? (
              <div className="space-y-4 pt-1">
                {/* Doctor Presets */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 mb-1.5">Calibration Presets:</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { label: 'Standard', vals: { model1_conf: 0.25, model2_conf: 0.25, model3_conf: 0.50 } },
                      { label: 'High Sensitivity', vals: { model1_conf: 0.15, model2_conf: 0.15, model3_conf: 0.35 } },
                      { label: 'Strict Precision', vals: { model1_conf: 0.40, model2_conf: 0.40, model3_conf: 0.70 } }
                    ].map((preset) => {
                      const isActive =
                        conf.model1_conf === preset.vals.model1_conf &&
                        conf.model2_conf === preset.vals.model2_conf &&
                        conf.model3_conf === preset.vals.model3_conf
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setConf(preset.vals)}
                          className={`px-2 py-1.5 rounded-xl border text-[10px] font-semibold transition text-center ${
                            isActive
                              ? 'border-sky-500 bg-sky-50 text-sky-800 shadow-2xs'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50/50'
                          }`}
                        >
                          {preset.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <ConfidenceSliders conf={conf} setConf={setConf} />
              </div>
            ) : !showAdvancedSliders ? (
              <div className="space-y-3 pt-1">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-medium">32 FDI Tooth Identification</span>
                    <span className="font-mono font-bold text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-full text-[11px]">
                      {conf.model1_conf.toFixed(2)} Standard
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-medium">Caries & Lesion Detection</span>
                    <span className="font-mono font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full text-[11px]">
                      {conf.model2_conf.toFixed(2)} High Sensitivity
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-medium">Restorations, Crowns, Implants</span>
                    <span className="font-mono font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full text-[11px]">
                      {conf.model3_conf.toFixed(2)} High Precision
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Thresholds are calibrated to PERLNEST clinical standards to maximize early decay detection without false positives.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAdvancedSliders(true)}
                  className="text-[11px] font-semibold text-sky-600 hover:text-sky-700 underline text-left"
                >
                  Adjust advanced sensitivity sliders (Optional)
                </button>
              </div>
            ) : (
              <div className="space-y-4 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-600">Advanced Parameter Sliders</span>
                  <button
                    type="button"
                    onClick={() => {
                      setConf({ model1_conf: 0.25, model2_conf: 0.25, model3_conf: 0.50 })
                      setShowAdvancedSliders(false)
                    }}
                    className="text-[10px] text-slate-500 hover:text-slate-800 underline"
                  >
                    Reset & Lock
                  </button>
                </div>
                <ConfidenceSliders conf={conf} setConf={setConf} />
              </div>
            )}

            {isConfDirty && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
                Confidence thresholds adjusted — re-run analysis to update radiographic results.
              </div>
            )}

            {/* Run Analysis Action Button */}
            <button
              type="button"
              disabled={!file || busy}
              onClick={handleRunAnalysis}
              className="mt-2 w-full flex items-center justify-center gap-2 rounded-full bg-[#1EB3E8] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-sky-500/20 transition hover:bg-[#189ECE] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {busy ? (
                <>
                  <span className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                  <span>Processing Radiograph…</span>
                </>
              ) : (
                <>
                  <span>{result ? 'Re-run Multi-Model Analysis' : 'Run Multi-Model Analysis'}</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </div>

          {/* 3. Clinical Patient Link & EHR Archive Card */}
          {user ? (
            <div className="rounded-3xl border border-sky-100 bg-sky-50/50 p-6 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <Stethoscope size={15} className="text-sky-500" />
                  <span>3. Electronic Health Record Sync</span>
                </h3>
                <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full font-semibold">EHR Cloud</span>
              </div>

              {user.role === 'doctor' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Assign to Patient:
                    </label>
                    <select
                      value={selectedPatientId}
                      onChange={(e) => setSelectedPatientId(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white py-2 px-3 text-xs text-slate-800 focus:border-sky-500 focus:outline-none shadow-sm"
                    >
                      <option value="">-- Unassigned (Test Mode) --</option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} ({p.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Doctor Clinical Notes / Diagnosis:
                    </label>
                    <textarea
                      rows={2}
                      value={clinicalNotes}
                      onChange={(e) => setClinicalNotes(e.target.value)}
                      placeholder="e.g. Tooth 36 restoration recommended; follow-up scheduled."
                      className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-sky-500 focus:outline-none shadow-sm"
                    />
                  </div>

                  {result && selectedPatientId && (
                    <button
                      type="button"
                      disabled={savingRecord}
                      onClick={handleSaveToRecord}
                      className="w-full flex items-center justify-center gap-1.5 rounded-full bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition disabled:opacity-50 shadow-sm"
                    >
                      <Save size={13} />
                      <span>
                        {savingRecord
                          ? 'Saving...'
                          : result.saved_scan_id || result.id
                          ? 'Sync Updated Clinical Notes to Record'
                          : 'Save Scan to Patient Record'}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-sky-200/70 bg-white p-3.5 shadow-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Your Dental Record</span>
                      <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-bold">Active Patient</span>
                    </div>
                    <div className="text-sm font-bold text-slate-900">{user.full_name}</div>
                    <div className="text-xs text-slate-500">{user.email} • ID: #{user.id?.slice(0, 8)}</div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Symptoms / Questions for Your Dentist:
                    </label>
                    <textarea
                      rows={2}
                      value={clinicalNotes}
                      onChange={(e) => setClinicalNotes(e.target.value)}
                      placeholder="e.g. Pain or sensitivity when drinking cold liquids on lower right side..."
                      className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-800 placeholder-slate-400 focus:border-sky-500 focus:outline-none shadow-sm"
                    />
                  </div>

                  {result && !(result.saved_scan_id || result.id) && (
                    <button
                      type="button"
                      disabled={savingRecord}
                      onClick={handleSaveToRecord}
                      className="w-full flex items-center justify-center gap-1.5 rounded-full bg-[#1EB3E8] py-2.5 text-xs font-semibold text-white hover:bg-[#189ECE] transition disabled:opacity-50 shadow-sm"
                    >
                      <Save size={13} />
                      <span>{savingRecord ? 'Archiving...' : 'Save Scan to My Dental History'}</span>
                    </button>
                  )}
                </div>
              )}

              {saveStatus && (
                <div className={`rounded-xl border p-3 text-xs space-y-2 ${
                  saveStatus.type === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                }`}>
                  <div className="flex items-center gap-2">
                    {saveStatus.type === 'error' ? (
                      <AlertCircle size={14} className="text-rose-600 shrink-0" />
                    ) : (
                      <Check size={14} className="text-emerald-600 shrink-0" />
                    )}
                    <span>{saveStatus.text}</span>
                  </div>
                  {saveStatus.type === 'success' && (
                    <Link
                      to={portalPath}
                      className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline pl-5"
                    >
                      <span>Open in {user.role === 'doctor' ? 'Doctor Portal' : 'Patient Portal'}</span>
                      <ArrowRight size={12} />
                    </Link>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl border border-slate-200 bg-white p-5 text-xs text-slate-600 flex items-center justify-between shadow-sm">
              <div>
                <span className="text-slate-900 font-semibold">Account Sign In</span>
                <p className="text-[11px] text-slate-500">Sign in to sync scans with clinical or personal records</p>
              </div>
              <Link
                to="/login"
                className="rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
              >
                Sign In
              </Link>
            </div>
          )}
        </div>

        {/* Right Column (8 cols): Interactive Workspace (Radiograph, 3D Arch, FDI Matrix) */}
        <div className="lg:col-span-8 min-w-0 space-y-4">
          {/* Workspace Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 bg-slate-100 rounded-2xl border border-slate-200">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCanvasMode('viewer')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition ${
                  canvasMode === 'viewer'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ScanLine size={14} className={canvasMode === 'viewer' ? 'text-sky-500' : ''} />
                <span>Panoramic Radiograph</span>
              </button>
              <button
                type="button"
                onClick={() => setCanvasMode('arch3d')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition ${
                  canvasMode === 'arch3d'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles size={14} className={canvasMode === 'arch3d' ? 'text-sky-500' : ''} />
                <span>3D Anatomical Arch</span>
              </button>
              <button
                type="button"
                onClick={() => setCanvasMode('fdimap')}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition ${
                  canvasMode === 'fdimap'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Database size={14} className={canvasMode === 'fdimap' ? 'text-emerald-500' : ''} />
                <span>32 FDI Matrix</span>
              </button>
            </div>
            <div className="flex items-center gap-2">
              {selectedFdiTooth && (
                <div className="flex items-center gap-1.5 rounded-full bg-sky-100 border border-sky-300 px-3 py-1 text-xs font-semibold text-sky-800 animate-fadeIn">
                  <span>Focused Tooth: #{selectedFdiTooth}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedFdiTooth(null)}
                    className="ml-1 rounded-full p-0.5 hover:bg-sky-200 text-sky-600 transition"
                    title="Clear tooth selection"
                  >
                    ×
                  </button>
                </div>
              )}
              <span className="text-[11px] text-slate-400 font-mono pr-2 hidden sm:inline">
                {result ? `${result.summary?.teeth_detected ?? 0} teeth mapped` : 'Awaiting inference'}
              </span>
            </div>
          </div>

          {canvasMode === 'viewer' && (
            <MedicalImageViewer
              result={result}
              previewUrl={filePreview}
              isAnalyzing={busy}
              onDownloadAnnotated={handleDownloadAnnotated}
            />
          )}

          {canvasMode === 'arch3d' && (
            <DentalArch3D
              rows={result?.rows || []}
              selectedFdi={selectedFdiTooth}
              onSelectTooth={(fdi) => setSelectedFdiTooth(normalizeFdi(fdi))}
            />
          )}

          {canvasMode === 'fdimap' && (
            <FdiGridMap
              rows={result?.rows || []}
              selectedFdi={selectedFdiTooth}
              onSelectFdi={(fdi) => setSelectedFdiTooth(normalizeFdi(fdi))}
            />
          )}
        </div>
      </div>

      {/* Analysis Summary Row */}
      <AnalysisSummaryGrid
        summary={result?.summary || emptySummary}
        hasResult={Boolean(result)}
      />

      {/* Tooth-Wise Findings Table */}
      <FindingsDataTable
        rows={result?.rows || []}
        onExportCsv={handleExportCsv}
        isExportDisabled={!result || (result?.rows || []).length === 0}
        isDoctor={user?.role === 'doctor'}
        selectedFdi={selectedFdiTooth}
        onSelectFdi={(fdi) => {
          const n = normalizeFdi(fdi)
          setSelectedFdiTooth((prev) => (prev === n ? null : n))
        }}
      />

      {/* Treatment Plan Cost & Insurance Estimator Modal */}
      {showCostEstimator && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto"
          onClick={() => setShowCostEstimator(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Treatment Cost & Insurance Estimator"
        >
          <div
            className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <TreatmentCostEstimator
              findings={result}
              patientName={user?.role === 'doctor' ? patients.find((p) => p.id === selectedPatientId)?.full_name : user?.full_name}
              onClose={() => setShowCostEstimator(false)}
            />
          </div>
        </div>
      )}

      {/* Decision Support Notice */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-600 flex items-start gap-3">
        <ShieldCheck size={18} className="text-slate-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-slate-900 font-semibold">Clinical Decision Support Notice: </strong>
          PERLNEST is a multi-model dental deep learning decision support platform. Model detections, segmentation masks, and tooth-wise associations must be verified by a licensed clinician.
        </div>
      </div>

      {/* Clinical PDF Report Modal */}
      <ClinicalReportModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        scan={result}
        patient={user?.role === 'doctor' ? patients.find((p) => p.id === selectedPatientId) : user}
        doctor={user?.role === 'doctor' ? user : { full_name: 'Dr. Sarah Mitchell, DDS' }}
      />

      {/* AI Copilot Drawer */}
      <CopilotDrawer
        isOpen={showCopilot}
        onClose={() => setShowCopilot(false)}
        role={user?.role || 'patient'}
        scan={result}
        onApplySoapNote={user?.role === 'doctor' ? (text) => {
          setClinicalNotes((prev) => (prev ? `${prev}\n\n${text}` : text))
          setShowCopilot(false)
        } : null}
      />
    </div>
  )
}

