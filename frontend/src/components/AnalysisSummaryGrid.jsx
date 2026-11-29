import React from 'react'
import {
  ScanLine,
  Activity,
  Zap,
  FlaskConical,
  Sparkles,
  Microscope,
  BadgeCheck
} from 'lucide-react'

export default function AnalysisSummaryGrid({ summary = {}, hasResult = false }) {
  const metrics = [
    {
      id: 'teeth',
      label: 'Unique Teeth Detected',
      value: summary.teeth_detected ?? 0,
      description: 'FDI tooth boxes',
      icon: ScanLine,
      color: 'blue',
      badge: 'Model 1',
    },
    {
      id: 'caries',
      label: 'Caries Assignments',
      value: summary.caries_assignments ?? 0,
      description: 'Caries masks',
      icon: Activity,
      color: 'rose',
      badge: 'Model 2',
    },
    {
      id: 'implants',
      label: 'Implant Assignments',
      value: summary.implant_assignments ?? 0,
      description: 'Titanium implants',
      icon: Zap,
      color: 'indigo',
      badge: 'Model 3',
    },
    {
      id: 'fillings',
      label: 'Filling Assignments',
      value: summary.filling_assignments ?? 0,
      description: 'Standard restorations',
      icon: FlaskConical,
      color: 'amber',
      badge: 'Model 3',
    },
    {
      id: 'composite',
      label: 'Composite Fillings',
      value: summary.composite_assignments ?? 0,
      description: 'Resin composite',
      icon: Sparkles,
      color: 'amber',
      badge: 'Model 3',
    },
    {
      id: 'amalgam',
      label: 'Amalgam Fillings',
      value: summary.amalgam_assignments ?? 0,
      description: 'Metallic amalgam',
      icon: Microscope,
      color: 'slate',
      badge: 'Model 3',
    },
    {
      id: 'crowns',
      label: 'Crown Assignments',
      value: summary.crown_assignments ?? 0,
      description: 'Prosthetic crowns',
      icon: BadgeCheck,
      color: 'purple',
      badge: 'Model 3',
    },
  ]

  const getColorClasses = (color) => {
    switch (color) {
      case 'rose':
        return {
          icon: 'text-rose-600 bg-rose-50 border-rose-200',
        }
      case 'indigo':
        return {
          icon: 'text-indigo-600 bg-indigo-50 border-indigo-200',
        }
      case 'amber':
        return {
          icon: 'text-amber-600 bg-amber-50 border-amber-200',
        }
      case 'purple':
        return {
          icon: 'text-purple-600 bg-purple-50 border-purple-200',
        }
      case 'slate':
        return {
          icon: 'text-slate-600 bg-slate-100 border-slate-200',
        }
      default:
        return {
          icon: 'text-sky-600 bg-sky-50 border-sky-200',
        }
    }
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6 border-b border-slate-200 pb-4">
        <div>
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
            Fused Tooth-Wise Findings Summary
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Model-generated findings associated with FDI teeth via spatial bounding-box overlap (threshold ≥ 0.15).
          </p>
        </div>
        <span className="text-[11px] font-mono text-slate-600 bg-slate-50 px-3 py-1 rounded-full border border-slate-200 font-medium">
          {hasResult ? 'Pipeline Processed' : 'Awaiting Inference'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {metrics.map((m) => {
          const { icon } = getColorClasses(m.color)
          const Icon = m.icon

          return (
            <div
              key={m.id}
              className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:bg-white hover:border-slate-300 hover:shadow-xs"
            >
              <div className="flex items-center justify-between gap-1.5 mb-2">
                <span className="text-xs font-semibold text-slate-800 truncate">
                  {m.label}
                </span>
                <span className={`p-1.5 rounded-lg border ${icon} shrink-0`}>
                  <Icon size={14} />
                </span>
              </div>

              <div className="text-2xl font-extrabold tracking-tight text-slate-900 font-mono">
                {hasResult ? m.value : '—'}
              </div>

              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                <span>{m.description}</span>
                <span className="font-mono text-[9px] text-slate-500">{m.badge}</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
