import React from 'react'
import {
  getRowFinding,
  formatScanDate,
  formatScanTime,
  normalizeFdi,
  formatScanImageSrc,
  formatDoctorName,
  getShortDisplayName,
  calculateTreatmentBreakdown
} from './findingMath'

export {
  getRowFinding,
  formatScanDate,
  formatScanTime,
  normalizeFdi,
  formatScanImageSrc,
  formatDoctorName,
  getShortDisplayName,
  calculateTreatmentBreakdown
}

/**
 * Generates styled badge component for any dental finding string.
 */
export function renderFindingBadge(findingStr) {
  const text = String(findingStr || 'Clear').trim()
  const lower = text.toLowerCase()

  if (lower.includes('caries')) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 border border-rose-200">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        {text}
      </span>
    )
  }
  if (lower.includes('implant')) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700 border border-sky-200">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
        {text}
      </span>
    )
  }
  if (lower.includes('filling') || lower.includes('composite')) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 border border-amber-200">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        {text}
      </span>
    )
  }
  if (lower.includes('crown')) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700 border border-purple-200">
        <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
        {text}
      </span>
    )
  }
  if (lower.includes('amalgam')) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 border border-slate-200">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
        {text}
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-3 py-1 text-xs font-medium text-slate-500 border border-slate-200">
      Clear / Healthy
    </span>
  )
}
