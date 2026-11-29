import React from 'react'
import { getRowFinding, normalizeFdi } from '../utils/findingUtils'

export default function FdiGridMap({ rows = [], onSelectFdi, selectedFdi }) {
  const normalizedSelected = normalizeFdi(selectedFdi)
  // Map rows by FDI using standardized finding extractor
  const findingsByFdi = new Map()
  rows.forEach((r) => {
    const fdi = Number(r.FDI ?? r.fdi ?? r.Tooth)
    if (fdi) {
      findingsByFdi.set(fdi, {
        fdi,
        finding: getRowFinding(r),
        confidence: Number(r['Tooth Confidence'] ?? r.tooth_confidence ?? 0),
        overlap: Number(r.Overlap ?? r.overlap ?? 0),
      })
    }
  })

  // Quadrants
  const q1 = [18, 17, 16, 15, 14, 13, 12, 11] // Upper Right
  const q2 = [21, 22, 23, 24, 25, 26, 27, 28] // Upper Left
  const q4 = [48, 47, 46, 45, 44, 43, 42, 41] // Lower Right
  const q3 = [31, 32, 33, 34, 35, 36, 37, 38] // Lower Left

  const renderToothCell = (fdi) => {
    const data = findingsByFdi.get(fdi)
    const isDetected = !!data
    const isSelected = normalizedSelected === fdi
    const finding = (data?.finding || '').toLowerCase()

    let badgeColor = 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
    let statusDot = null

    if (isDetected) {
      if (finding.includes('caries')) {
        badgeColor = 'bg-rose-50 border-rose-300 text-rose-700 shadow-xs'
        statusDot = <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
      } else if (finding.includes('implant')) {
        badgeColor = 'bg-sky-50 border-sky-300 text-sky-700 shadow-xs'
        statusDot = <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
      } else if (finding.includes('filling') || finding.includes('composite')) {
        badgeColor = 'bg-amber-50 border-amber-300 text-amber-700 shadow-xs'
        statusDot = <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      } else if (finding.includes('crown')) {
        badgeColor = 'bg-purple-50 border-purple-300 text-purple-700 shadow-xs'
        statusDot = <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
      } else {
        badgeColor = 'bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs'
        statusDot = <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      }
    }

    return (
      <button
        key={fdi}
        type="button"
        onClick={() => onSelectFdi && onSelectFdi(fdi)}
        className={`group relative flex flex-col items-center justify-center rounded-xl border p-2 text-center transition-all ${badgeColor} ${
          isSelected ? 'ring-2 ring-sky-500 ring-offset-2 ring-offset-white scale-105 z-10 font-bold' : 'hover:scale-105'
        }`}
        title={`FDI ${fdi}: ${isDetected ? data.finding : 'Undetected'}`}
      >
        <span className="font-mono text-xs font-bold">{fdi}</span>
        <div className="mt-1 flex items-center gap-1">
          {statusDot}
          {isDetected && (
            <span className="text-[9px] font-medium uppercase tracking-tight truncate max-w-[42px]">
              {data.finding !== 'None' && data.finding !== 'Clear' ? data.finding.slice(0, 4) : 'OK'}
            </span>
          )}
        </div>
      </button>
    )
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 pb-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
            32-Tooth Universal FDI Dental Matrix
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Interactive anatomical tooth quadrants synchronized with PERLNEST neural network findings
          </p>
        </div>
        <span className="rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-mono font-semibold text-sky-700 self-start">
          {findingsByFdi.size} / 32 Teeth Identified
        </span>
      </div>

      <div className="space-y-6">
        {/* Upper Arch (Maxilla) */}
        <div>
          <div className="mb-2 flex justify-between text-xs font-semibold tracking-wider uppercase text-slate-500">
            <span>Maxilla Right (Q1)</span>
            <span className="text-sky-600 font-bold">Upper Jaw</span>
            <span>Maxilla Left (Q2)</span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-[repeat(16,minmax(0,1fr))] gap-1.5 sm:gap-2">
            {q1.map(renderToothCell)}
            {q2.map(renderToothCell)}
          </div>
        </div>

        {/* Midline separator */}
        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-dashed border-slate-200" />
          </div>
          <div className="relative flex justify-center text-[10px] uppercase tracking-widest text-slate-400 font-bold">
            <span className="bg-white px-4">Occlusal Masticatory Plane</span>
          </div>
        </div>

        {/* Lower Arch (Mandible) */}
        <div>
          <div className="mb-2 flex justify-between text-xs font-semibold tracking-wider uppercase text-slate-500">
            <span>Mandible Right (Q4)</span>
            <span className="text-sky-600 font-bold">Lower Jaw</span>
            <span>Mandible Left (Q3)</span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-[repeat(16,minmax(0,1fr))] gap-1.5 sm:gap-2">
            {q4.map(renderToothCell)}
            {q3.map(renderToothCell)}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-slate-700">Classification:</span>
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Healthy
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-700">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> Caries
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-700">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> Filling / Restored
          </span>
          <span className="inline-flex items-center gap-1.5 text-purple-700">
            <span className="h-2 w-2 rounded-full bg-purple-500" /> Crown
          </span>
          <span className="inline-flex items-center gap-1.5 text-sky-700">
            <span className="h-2 w-2 rounded-full bg-sky-500" /> Implant
          </span>
        </div>
        <span className="text-[11px] text-slate-400">Click any tooth to inspect</span>
      </div>
    </div>
  )
}
