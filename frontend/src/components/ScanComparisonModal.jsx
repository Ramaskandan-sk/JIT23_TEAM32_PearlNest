import React, { useState, useEffect } from 'react'
import {
  GitCompare,
  X,
  Calendar,
  ShieldCheck
} from 'lucide-react'
import { formatScanDate, formatScanImageSrc } from '../utils/findingUtils'
import { apiFetch, safeParseJson } from '../utils/apiClient'

export default function ScanComparisonModal({
  isOpen,
  onClose,
  scans = [],
  patientName = 'Patient'
}) {
  // Always declare hooks unconditionally at top level (Rules of Hooks)
  const [scanAId, setScanAId] = useState('')
  const [scanBId, setScanBId] = useState('')
  const [scanDetails, setScanDetails] = useState({})
  const [loadingImages, setLoadingImages] = useState({ a: false, b: false })

  // Sync default scan selections & clear stale cached details on close
  useEffect(() => {
    if (!isOpen) {
      setScanDetails({})
      return
    }
    if (scans.length >= 2) {
      setScanAId((prev) =>
        scans.some((s) => s.id === prev) ? prev : scans[scans.length - 1]?.id || ''
      )
      setScanBId((prev) =>
        scans.some((s) => s.id === prev) ? prev : scans[0]?.id || ''
      )
    }
  }, [isOpen, scans])

  // Fetch full scan records (including offloaded/rehydrated images) when selected
  useEffect(() => {
    if (!isOpen) return
    let active = true

    const loadDetail = async (scanId, slotKey) => {
      if (!scanId) return
      const summaryEntry = scans.find((s) => s.id === scanId)
      if (summaryEntry?.annotated_image || scanDetails[scanId]?.annotated_image) {
        return
      }
      setLoadingImages((prev) => ({ ...prev, [slotKey]: true }))
      try {
        const res = await apiFetch(`/api/scans/${scanId}`)
        if (res.ok) {
          const data = await safeParseJson(res)
          if (active && data.scan) {
            setScanDetails((prev) => ({ ...prev, [scanId]: data.scan }))
          }
        }
      } catch (err) {
        console.warn(`Could not fetch comparison scan detail (${scanId}):`, err)
      } finally {
        if (active) {
          setLoadingImages((prev) => ({ ...prev, [slotKey]: false }))
        }
      }
    }

    loadDetail(scanAId, 'a')
    loadDetail(scanBId, 'b')

    return () => {
      active = false
    }
  }, [isOpen, scanAId, scanBId, scans])

  // Escape key & body scroll lock
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen, onClose])

  if (!isOpen || !scans || scans.length < 2) return null

  const scanASummary = scans.find((s) => s.id === scanAId) || scans[scans.length - 1]
  const scanBSummary = scans.find((s) => s.id === scanBId) || scans[0]
  const scanA = { ...scanASummary, ...(scanDetails[scanASummary?.id] || {}) }
  const scanB = { ...scanBSummary, ...(scanDetails[scanBSummary?.id] || {}) }

  const dateA = formatScanDate(scanA)
  const dateB = formatScanDate(scanB)

  const summaryA = scanA?.summary || {}
  const summaryB = scanB?.summary || {}

  const cariesA = summaryA.caries_assignments ?? 0
  const cariesB = summaryB.caries_assignments ?? 0

  const fillingsA = summaryA.filling_assignments ?? 0
  const fillingsB = summaryB.filling_assignments ?? 0

  const crownsA = (summaryA.crown_assignments ?? 0) + (summaryA.implant_assignments ?? 0)
  const crownsB = (summaryB.crown_assignments ?? 0) + (summaryB.implant_assignments ?? 0)

  const deltaCaries = cariesB - cariesA
  const deltaFillings = fillingsB - fillingsA

  const imgSrcA = formatScanImageSrc(scanA?.annotated_image || scanA?.original_image)
  const imgSrcB = formatScanImageSrc(scanB?.annotated_image || scanB?.original_image)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Radiographic Progression Comparison"
    >
      <div
        className="relative w-full max-w-6xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-50 text-sky-600 border border-sky-200">
                <GitCompare size={15} />
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-sky-600 font-mono">
                Longitudinal Progression Surveillance
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Radiographic Progression & Comparison
            </h2>
            <p className="text-xs text-slate-500">
              Comparative analysis for <strong className="text-slate-800">{patientName}</strong> across sequential imaging milestones.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition self-start sm:self-center"
            aria-label="Close comparison"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scan Selection Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Baseline Scan (Earlier Milestone):
            </label>
            <select
              value={scanAId}
              onChange={(e) => setScanAId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white py-2 px-3 text-xs text-slate-800 focus:outline-none focus:border-sky-500 font-medium"
            >
              {scans.map((s) => (
                <option key={s.id} value={s.id}>
                  {formatScanDate(s)} • {s.patient_name || 'Patient'} • #{s.id?.slice(0, 8)} ({s.summary?.caries_assignments ?? 0} Caries)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Follow-up Scan (Current Milestone):
            </label>
            <select
              value={scanBId}
              onChange={(e) => setScanBId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white py-2 px-3 text-xs text-slate-800 focus:outline-none focus:border-sky-500 font-medium"
            >
              {scans.map((s) => (
                <option key={s.id} value={s.id}>
                  {formatScanDate(s)} • {s.patient_name || 'Patient'} • #{s.id?.slice(0, 8)} ({s.summary?.caries_assignments ?? 0} Caries)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Delta Telemetry Assessment Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs">
            <span className="text-[10px] font-bold uppercase text-slate-400">Baseline Caries</span>
            <div className="text-xl font-black text-slate-800 font-mono mt-0.5">{cariesA}</div>
            <span className="text-[10px] text-slate-500">{dateA}</span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs">
            <span className="text-[10px] font-bold uppercase text-slate-400">Follow-up Caries</span>
            <div className="text-xl font-black text-rose-600 font-mono mt-0.5">{cariesB}</div>
            <span className="text-[10px] text-slate-500">{dateB}</span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs">
            <span className="text-[10px] font-bold uppercase text-slate-400">Decay Delta</span>
            <div className={`text-xl font-black font-mono mt-0.5 ${deltaCaries < 0 ? 'text-emerald-600' : deltaCaries > 0 ? 'text-rose-600' : 'text-slate-800'}`}>
              {deltaCaries > 0 ? `+${deltaCaries}` : deltaCaries}
            </div>
            <span className="text-[10px] font-medium text-slate-500">
              {deltaCaries < 0 ? 'Treated / Restored' : deltaCaries > 0 ? 'New Demineralization' : 'Stable Margin'}
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs">
            <span className="text-[10px] font-bold uppercase text-slate-400">Restorations Delta</span>
            <div className="text-xl font-black text-sky-600 font-mono mt-0.5">
              {deltaFillings > 0 ? `+${deltaFillings}` : deltaFillings}
            </div>
            <span className="text-[10px] font-medium text-slate-500">
              {deltaFillings > 0 ? 'Composites Placed' : 'No Changes'}
            </span>
          </div>
        </div>

        {/* Side-by-Side Radiograph Viewers */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Baseline Radiograph */}
          <div className="rounded-3xl border border-slate-200 overflow-hidden bg-slate-900 shadow-sm flex flex-col">
            <div className="bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-300 flex items-center justify-between border-b border-slate-800">
              <span className="flex items-center gap-1.5 text-sky-400">
                <Calendar size={13} />
                <span>Baseline: {dateA}</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">#{scanA?.id?.slice(0, 8)}</span>
            </div>
            <div className="p-4 flex items-center justify-center flex-1 bg-slate-950/80 min-h-[240px]">
              {loadingImages.a ? (
                <div className="flex flex-col items-center gap-2 text-xs text-slate-400">
                  <div className="h-6 w-6 rounded-full border-2 border-sky-400 border-t-transparent animate-spin" />
                  <span>Loading radiograph...</span>
                </div>
              ) : imgSrcA ? (
                <img
                  src={imgSrcA}
                  alt="Baseline Radiograph"
                  className="max-h-[300px] w-full object-contain"
                />
              ) : (
                <div className="text-xs text-slate-400">Image not available for baseline scan</div>
              )}
            </div>
            <div className="bg-slate-900 p-3 text-[11px] text-slate-300 border-t border-slate-800 flex justify-between">
              <span>Teeth: <strong>{summaryA.teeth_detected ?? '-'}</strong></span>
              <span>Caries: <strong className="text-rose-400">{cariesA}</strong></span>
              <span>Fillings: <strong className="text-amber-400">{fillingsA}</strong></span>
              <span>Crowns: <strong className="text-purple-400">{crownsA}</strong></span>
            </div>
          </div>

          {/* Follow-up Radiograph */}
          <div className="rounded-3xl border border-slate-200 overflow-hidden bg-slate-900 shadow-sm flex flex-col">
            <div className="bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-300 flex items-center justify-between border-b border-slate-800">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <Calendar size={13} />
                <span>Follow-up: {dateB}</span>
              </span>
              <span className="text-[10px] font-mono text-slate-400">#{scanB?.id?.slice(0, 8)}</span>
            </div>
            <div className="p-4 flex items-center justify-center flex-1 bg-slate-950/80 min-h-[240px]">
              {loadingImages.b ? (
                <div className="flex flex-col items-center gap-2 text-xs text-slate-400">
                  <div className="h-6 w-6 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
                  <span>Loading radiograph...</span>
                </div>
              ) : imgSrcB ? (
                <img
                  src={imgSrcB}
                  alt="Follow-up Radiograph"
                  className="max-h-[300px] w-full object-contain"
                />
              ) : (
                <div className="text-xs text-slate-400">Image not available for follow-up scan</div>
              )}
            </div>
            <div className="bg-slate-900 p-3 text-[11px] text-slate-300 border-t border-slate-800 flex justify-between">
              <span>Teeth: <strong>{summaryB.teeth_detected ?? '-'}</strong></span>
              <span>Caries: <strong className="text-rose-400">{cariesB}</strong></span>
              <span>Fillings: <strong className="text-amber-400">{fillingsB}</strong></span>
              <span>Crowns: <strong className="text-purple-400">{crownsB}</strong></span>
            </div>
          </div>
        </div>

        {/* Clinical Impression Comparison Box */}
        <div className="rounded-2xl border border-sky-100 bg-sky-50/70 p-4 text-xs text-slate-700 space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-sky-800 uppercase tracking-wider text-[11px]">
            <ShieldCheck size={14} className="text-sky-600" />
            <span>Automated Longitudinal Surveillance Verdict</span>
          </div>
          <p className="leading-relaxed">
            {deltaCaries < 0 ? (
              <span className="text-emerald-800 font-medium">
                Active demineralization successfully reduced from baseline. Restorative intervention completed.
              </span>
            ) : deltaCaries > 0 ? (
              <span className="text-rose-800 font-medium">
                New radiolucent areas identified since baseline. Clinical evaluation for restorative care recommended.
              </span>
            ) : (
              <span className="text-slate-800">
                Dental health landmarks remain stable across both imaging milestones. Continued periodic 6-month prophylaxis indicated.
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  )
}
