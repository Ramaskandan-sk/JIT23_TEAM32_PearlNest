import React, { useState, useMemo, useEffect } from 'react'
import {
  Calculator,
  ShieldCheck,
  CheckCircle2,
  Plus,
  Trash2,
  Printer,
  IndianRupee,
  CreditCard,
  Sparkles,
  Info,
  X,
  Download
} from 'lucide-react'
import { getRowFinding, calculateTreatmentBreakdown } from '../utils/findingUtils'

const INSURANCE_PLANS = [
  {
    id: 'delta',
    name: 'Delta Dental Premier PPO',
    deductible: 50,
    preventivePct: 100,
    basicPct: 80,
    majorPct: 50,
    badge: 'Popular'
  },
  {
    id: 'metlife',
    name: 'MetLife PDP Plus Dental',
    deductible: 50,
    preventivePct: 100,
    basicPct: 80,
    majorPct: 50,
    badge: 'Comprehensive'
  },
  {
    id: 'cigna',
    name: 'Cigna Total Dental Choice',
    deductible: 75,
    preventivePct: 100,
    basicPct: 70,
    majorPct: 40,
    badge: 'Standard'
  },
  {
    id: 'aetna',
    name: 'Aetna Dental Direct Preferred',
    deductible: 50,
    preventivePct: 100,
    basicPct: 80,
    majorPct: 50,
    badge: 'Preferred'
  },
  {
    id: 'none',
    name: 'No Insurance (Self-Pay Cash Courtesy)',
    deductible: 0,
    preventivePct: 0,
    basicPct: 0,
    majorPct: 0,
    discountPct: 15,
    badge: '15% Cash Discount'
  }
]

const PROCEDURE_CATALOG = [
  { code: 'D0330', name: 'Panoramic Radiographic Image (OPG)', category: 'diagnostic', fee: 145 },
  { code: 'D0120', name: 'Periodic Oral Evaluation', category: 'preventive', fee: 65 },
  { code: 'D1110', name: 'Prophylaxis - Adult Dental Cleaning', category: 'preventive', fee: 110 },
  { code: 'D2391', name: 'Resin Composite - 1 Surface, Posterior', category: 'basic', fee: 225 },
  { code: 'D2392', name: 'Resin Composite - 2 Surfaces, Posterior', category: 'basic', fee: 295 },
  { code: 'D2740', name: 'Crown - Porcelain / Ceramic Substrate', category: 'major', fee: 1250 },
  { code: 'D1206', name: 'Topical Fluoride Varnish Application', category: 'preventive', fee: 45 },
  { code: 'D4341', name: 'Periodontal Scaling & Root Planing (Per Quad)', category: 'basic', fee: 320 }
]

export default function TreatmentCostEstimator({
  findings = null,
  patientName = '',
  onClose = null
}) {
  const [selectedPlanId, setSelectedPlanId] = useState('delta')

  // Derive initial procedures based on AI findings
  const initialItems = useMemo(() => {
    const list = [
      { id: 'proc_opg', code: 'D0330', name: 'Panoramic Radiographic Analysis (OPG)', category: 'diagnostic', fee: 145, tooth: 'All' },
      { id: 'proc_eval', code: 'D0120', name: 'Comprehensive Dental Exam & Evaluation', category: 'preventive', fee: 65, tooth: 'All' }
    ]

    const rows = findings?.rows || []
    const cariesTeeth = rows
      .filter((r) => getRowFinding(r).toLowerCase().includes('caries'))
      .map((r) => String(r.FDI || r.fdi || r.Tooth || ''))
      .filter(Boolean)

    if (cariesTeeth.length > 0) {
      cariesTeeth.forEach((tooth, idx) => {
        list.push({
          id: `proc_caries_${tooth}_${idx}`,
          code: 'D2392',
          name: `Resin-Based Composite Restoration (Tooth ${tooth})`,
          category: 'basic',
          fee: 295,
          tooth: tooth
        })
      })
    } else {
      // Default standard preventive cleaning if no caries detected
      list.push({
        id: 'proc_clean',
        code: 'D1110',
        name: 'Prophylaxis - Adult Dental Cleaning',
        category: 'preventive',
        fee: 110,
        tooth: 'All'
      })
    }

    return list
  }, [findings])

  const [procedures, setProcedures] = useState(initialItems)
  const [selectedCatalogCode, setSelectedCatalogCode] = useState('')

  // Keep procedures synchronized whenever findings change or load
  useEffect(() => {
    setProcedures(initialItems)
  }, [initialItems])

  const activePlan = INSURANCE_PLANS.find((p) => p.id === selectedPlanId) || INSURANCE_PLANS[0]

  // Add procedure from catalog
  const handleAddProcedure = () => {
    if (!selectedCatalogCode) return
    const catalogItem = PROCEDURE_CATALOG.find((p) => p.code === selectedCatalogCode)
    if (!catalogItem) return

    setProcedures((prev) => [
      ...prev,
      {
        id: `custom_${Date.now()}_${catalogItem.code}`,
        code: catalogItem.code,
        name: catalogItem.name,
        category: catalogItem.category,
        fee: catalogItem.fee,
        tooth: 'Selected'
      }
    ])
    setSelectedCatalogCode('')
  }

  const handleRemoveProcedure = (id) => {
    setProcedures((prev) => prev.filter((p) => p.id !== id))
  }

  // Shared cost & deductible breakdown
  const {
    lineItems,
    totalUcrFee,
    totalInsuranceCovered,
    patientEstimatedCopay,
    discountAmount
  } = useMemo(
    () => calculateTreatmentBreakdown(procedures, activePlan),
    [procedures, activePlan]
  )

  const monthlyCareCredit = Math.round((patientEstimatedCopay / 12) * 100) / 100

  const handlePrint = () => {
    window.print()
  }

  const handleExportClaimCsv = () => {
    if (lineItems.length === 0) return
    const headers = [
      'Line #',
      'Tooth / Area',
      'CDT Code',
      'Procedure Description',
      'Category',
      'UCR Fee (₹)',
      'Estimated Insurance (₹)',
      'Patient Co-Pay (₹)',
      'Insurance Carrier'
    ]

    const csvRows = [headers.join(',')]
    lineItems.forEach((proc, idx) => {
      const row = [
        idx + 1,
        `"${proc.tooth || 'General'}"`,
        `"${proc.code}"`,
        `"${(proc.name || '').replace(/"/g, '""')}"`,
        `"${proc.category}"`,
        proc.fee.toFixed(2),
        proc.estimatedCovered.toFixed(2),
        proc.estimatedCopay.toFixed(2),
        `"${activePlan.name}"`
      ]
      csvRows.push(row.join(','))
    })

    csvRows.push([
      'TOTAL',
      '""',
      '""',
      '"Summary Total"',
      '""',
      totalUcrFee.toFixed(2),
      totalInsuranceCovered.toFixed(2),
      patientEstimatedCopay.toFixed(2),
      `"${activePlan.name}"`
    ].join(','))

    const blob = new Blob(['\ufeff' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    const safePatient = (patientName || 'Patient').replace(/[^a-zA-Z0-9]/g, '_')
    link.download = `ADA_Dental_Claim_Estimate_${safePatient}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-50 text-sky-600 border border-sky-200">
              <Calculator size={15} />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-sky-600 font-mono">
              Chairside Financial Transparency
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Treatment Cost & Insurance Estimator
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Real-time ADA CDT procedure pricing, insurance coverage breakdown, and monthly financing options
            {patientName ? ` for ${patientName}` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportClaimCsv}
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 bg-sky-50 px-4 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition shadow-xs"
            title="Export formal ADA CDT procedure claim breakdown to CSV"
          >
            <Download size={13} className="text-sky-600" />
            <span>Export Claim CSV</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-xs"
          >
            <Printer size={13} className="text-slate-500" />
            <span>Print Estimate</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Insurance Plan Selector */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
          Select Dental Insurance Carrier / Payment Tier:
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {INSURANCE_PLANS.map((plan) => (
            <button
              key={plan.id}
              type="button"
              onClick={() => setSelectedPlanId(plan.id)}
              className={`p-3.5 rounded-2xl border text-left transition flex flex-col justify-between ${
                selectedPlanId === plan.id
                  ? 'border-sky-500 bg-sky-50/60 shadow-xs ring-1 ring-sky-500'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <span className="text-xs font-bold text-slate-900 leading-snug">{plan.name}</span>
                <span className="shrink-0 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  {plan.badge}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-2">
                {plan.id === 'none'
                  ? '15% prompt cash courtesy discount'
                  : `Prev: ${plan.preventivePct}% • Basic: ${plan.basicPct}% • Major: ${plan.majorPct}%`}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Procedure Ledger Table */}
      <div className="rounded-2xl border border-slate-200 overflow-hidden">
        <div className="bg-slate-50/80 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Recommended Care Items ({procedures.length})
          </span>
          <span className="text-[11px] text-slate-500 font-mono">Derived from AI Findings & Treatment Plan</span>
        </div>

        <div className="divide-y divide-slate-100">
          {procedures.map((proc) => (
            <div key={proc.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/40 transition">
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 shrink-0">
                  {proc.code}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800 truncate">{proc.name}</div>
                  <div className="text-[10px] text-slate-400 capitalize">
                    {proc.category} • Tooth: {proc.tooth}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-bold text-slate-900 font-mono">₹{proc.fee.toFixed(2)}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveProcedure(proc.id)}
                  className="p-1 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 transition"
                  title="Remove item"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}

          {procedures.length === 0 && (
            <div className="p-6 text-center text-xs text-slate-400">
              No procedures in treatment estimate. Add a procedure below.
            </div>
          )}
        </div>

        {/* Add Procedure Toolbar */}
        <div className="bg-slate-50/60 p-3 border-t border-slate-200 flex flex-wrap items-center gap-2">
          <select
            value={selectedCatalogCode}
            onChange={(e) => setSelectedCatalogCode(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white py-1.5 px-3 text-xs text-slate-800 focus:outline-none focus:border-sky-500 flex-1 min-w-[200px]"
          >
            <option value="">-- Add another procedure from ADA catalog --</option>
            {PROCEDURE_CATALOG.map((cat) => (
              <option key={cat.code} value={cat.code}>
                {cat.code} - {cat.name} (₹{cat.fee}.00)
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAddProcedure}
            disabled={!selectedCatalogCode}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition disabled:opacity-40"
          >
            <Plus size={13} />
            <span>Add Item</span>
          </button>
        </div>
      </div>

      {/* Financial Summary Calculation Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Clinic Fee */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
            Standard Clinic Fee (UCR)
          </span>
          <div className="text-2xl font-black text-slate-800 font-mono">₹{totalUcrFee.toFixed(2)}</div>
          <span className="text-[10px] text-slate-400">Full pre-insurance value</span>
        </div>

        {/* Insurance Contribution / Discount */}
        <div className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4">
          <span className="text-[11px] font-semibold text-sky-700 uppercase tracking-wider block mb-1">
            {activePlan.id === 'none' ? 'Cash Courtesy Discount' : 'Est. Insurance Coverage'}
          </span>
          <div className="text-2xl font-black text-sky-700 font-mono">
            {activePlan.id === 'none' ? `-₹${discountAmount.toFixed(2)}` : `-₹${totalInsuranceCovered.toFixed(2)}`}
          </div>
          <span className="text-[10px] text-sky-600">
            {activePlan.id === 'none' ? '15% prompt payment savings' : `Paid directly by ${activePlan.name}`}
          </span>
        </div>

        {/* Patient Estimated Co-pay */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <span className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wider block mb-1">
            Patient Estimated Out-of-Pocket
          </span>
          <div className="text-2xl font-black text-emerald-700 font-mono">₹{patientEstimatedCopay.toFixed(2)}</div>
          <span className="text-[10px] text-emerald-600 font-medium">Estimated chairside balance</span>
        </div>
      </div>

      {/* Monthly Flexible Financing Box */}
      <div className="rounded-2xl border border-sky-100 bg-gradient-to-r from-sky-50/80 to-indigo-50/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-white border border-sky-200 text-sky-600 flex items-center justify-center shrink-0 shadow-xs">
            <IndianRupee size={18} />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900">
              Flexible Monthly Financing with CareCredit® / Sunbit
            </div>
            <div className="text-[11px] text-slate-600">
              0% Interest for 12 months on balances over ₹200. Instant approval with soft credit check.
            </div>
          </div>
        </div>

        <div className="sm:text-right shrink-0">
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
            As Low As
          </span>
          <span className="text-lg font-black text-slate-900 font-mono">₹{monthlyCareCredit}/mo</span>
        </div>
      </div>

      {/* Legal Dental Disclaimer */}
      <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-[11px] text-slate-500 flex items-start gap-2">
        <Info size={14} className="shrink-0 mt-0.5 text-slate-400" />
        <span>
          <strong>Insurance Disclaimer:</strong> This estimate is generated based on standard in-network fee schedules and benefit tier percentages. Actual insurance reimbursement depends on your individual remaining annual maximum, verified deductible status, and policy exclusions at the time of claim adjudication.
        </span>
      </div>
    </div>
  )
}

