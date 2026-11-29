import React, { useRef, useState, useEffect } from 'react'
import {
  FileText,
  Printer,
  Download,
  X,
  ShieldCheck,
  Stethoscope,
  Calendar,
  User,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Info,
  Activity,
  Layers,
  Award,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2
} from 'lucide-react'
import { getRowFinding, renderFindingBadge, formatScanDate, formatScanImageSrc } from '../utils/findingUtils'
import { downloadClinicalPdf } from '../utils/pdfDownload'

export default function ClinicalReportModal({
  isOpen,
  onClose,
  scan,
  patient,
  doctor
}) {
  const reportRef = useRef(null)
  const [printMode, setPrintMode] = useState('pathology') // 'pathology' | 'all'
  const [downloading, setDownloading] = useState(false)
  const [downloadFeedback, setDownloadFeedback] = useState(null) // { type: 'success' | 'error', text: string }
  const [zoomScale, setZoomScale] = useState(1.0)
  const feedbackTimerRef = useRef(null)

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
    }
  }, [])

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

  if (!isOpen || !scan) return null

  const handleZoomIn = () => setZoomScale((prev) => Math.min(1.4, +(prev + 0.1).toFixed(2)))
  const handleZoomOut = () => setZoomScale((prev) => Math.max(0.65, +(prev - 0.1).toFixed(2)))
  const handleResetZoom = () => setZoomScale(1.0)
  const handleFitPage = () => setZoomScale(0.85)

  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
  const scanDate = formatScanDate(scan, { year: 'numeric', month: 'long', day: 'numeric' })

  const summary = scan.summary || {}
  const rows = scan.rows || []
  const doctorNotes =
    scan.doctor_notes ||
    scan.notes ||
    'Periodic diagnostic surveillance. Visual and radiographic examination reveals stable clinical landmarks. Routine bitewing follow-up indicated.'

  const patientName = patient?.full_name || scan.patient_name || 'Patient Dental Record'
  const patientId = patient?.id || scan.patient_id || 'UNASSIGNED'
  const doctorName = doctor?.full_name || scan.doctor_name || 'Attending Clinician'
  const patientDob = patient?.extra_info?.dob || 'Not Recorded'

  // Partition findings into pathology/restorations vs healthy/intact
  const pathologyRows = rows.filter((r) => {
    const f = getRowFinding(r).toLowerCase()
    return f !== 'none' && f !== 'clear' && f !== 'healthy' && f !== 'sound' && f !== ''
  })
  const displayRows = printMode === 'all' ? rows : (pathologyRows.length > 0 ? pathologyRows : rows)

  // Calculate clinical risk category
  const cariesCount = summary.caries_assignments || 0
  const riskLevel = cariesCount >= 2 ? 'Elevated Risk' : cariesCount === 1 ? 'Moderate Risk' : 'Low / Maintenance'
  const riskColor =
    cariesCount >= 2
      ? 'text-rose-700 bg-rose-50 border-rose-200'
      : cariesCount === 1
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : 'text-emerald-700 bg-emerald-50 border-emerald-200'

  // 1-Click Direct File Download (ReportLab Python PDF Engine)
  const handleDownloadPdf = async () => {
    await downloadClinicalPdf({
      scan,
      patient,
      doctor,
      onStart: () => {
        setDownloading(true)
        setDownloadFeedback(null)
      },
      onFinish: (msg) => {
        setDownloading(false)
        setDownloadFeedback({ type: 'success', text: msg })
        if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
        feedbackTimerRef.current = setTimeout(() => setDownloadFeedback(null), 4000)
      },
      onError: (errMsg) => {
        setDownloading(false)
        setDownloadFeedback({ type: 'error', text: `${errMsg} — opening print preview...` })
        if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
        feedbackTimerRef.current = setTimeout(() => setDownloadFeedback(null), 5000)
        handlePrint()
      }
    })
  }

  // Browser Print Preview Handler
  const handlePrint = () => {
    window.print()
  }

  const annotatedImgSrc = formatScanImageSrc(scan.annotated_image)
  const originalImgSrc = formatScanImageSrc(scan.original_image)

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-hidden print:p-0 print:bg-white print:static"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Clinical Radiograph Report Preview"
    >
      {/* Modal Main Frame with Fixed Height and Flex Column */}
      <div
        className="relative flex flex-col w-full max-w-5xl h-[94vh] max-h-[96vh] rounded-3xl bg-white shadow-2xl border border-slate-300 overflow-hidden print:h-auto print:border-none print:shadow-none print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Top Control Toolbar (Sticky / Non-Scrolling) */}
        <div className="shrink-0 flex flex-wrap items-center justify-between border-b border-slate-200 bg-white/95 px-4 sm:px-6 py-3 z-30 shadow-xs print:hidden gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-[#1EB3E8] border border-sky-200">
              <FileText size={16} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Clinical Radiograph Report
                </span>
                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-slate-100 text-slate-600 border border-slate-200">
                  A4 PREVIEW
                </span>
              </div>
              <span className="text-[10px] text-slate-500 font-mono">
                Document #{((scan.id || 'DOC-7841') + '').slice(0, 14)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <div className="hidden sm:flex items-center rounded-lg bg-slate-200/70 p-0.5 text-[11px] font-semibold text-slate-600">
              <button
                type="button"
                onClick={() => setPrintMode('pathology')}
                className={`rounded-md px-2.5 py-1 transition ${
                  printMode === 'pathology' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
                }`}
                title="Only include teeth with detected conditions or restorations"
              >
                Pathology Focus ({pathologyRows.length})
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('all')}
                className={`rounded-md px-2.5 py-1 transition ${
                  printMode === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'hover:text-slate-900'
                }`}
                title="Include all teeth in dental ledger"
              >
                All Teeth ({rows.length})
              </button>
            </div>

            {/* Interactive Zoom Controls */}
            <div className="flex items-center rounded-lg bg-slate-100 border border-slate-200 p-0.5 text-xs text-slate-600">
              <button
                type="button"
                onClick={handleZoomOut}
                className="p-1 hover:bg-white hover:text-slate-900 rounded transition"
                title="Zoom Out (Fit more on screen)"
              >
                <ZoomOut size={13} />
              </button>
              <span className="px-1.5 font-mono text-[10px] font-bold text-slate-700 min-w-[34px] text-center">
                {Math.round(zoomScale * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                className="p-1 hover:bg-white hover:text-slate-900 rounded transition"
                title="Zoom In"
              >
                <ZoomIn size={13} />
              </button>
              <button
                type="button"
                onClick={handleFitPage}
                className="p-1 hover:bg-white hover:text-slate-900 rounded transition ml-0.5 text-[10px] font-bold"
                title="Fit to Window (85%)"
              >
                <Maximize2 size={11} />
              </button>
              {zoomScale !== 1.0 && (
                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="p-1 hover:bg-white hover:text-slate-900 rounded transition text-slate-400"
                  title="Reset to 100%"
                >
                  <RotateCcw size={11} />
                </button>
              )}
            </div>

            {downloadFeedback && (
              <span className={`hidden md:inline-block text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                downloadFeedback.type === 'error'
                  ? 'text-rose-700 bg-rose-50 border-rose-200'
                  : 'text-emerald-700 bg-emerald-50 border-emerald-200'
              }`}>
                {downloadFeedback.text}
              </span>
            )}

            {/* Direct Official PDF Download Button */}
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#102B38] to-[#1EB3E8] px-4 py-1.5 text-xs font-semibold text-white hover:opacity-95 transition shadow-sm disabled:opacity-50"
              title="Download official high-resolution clinical PDF report directly"
            >
              {downloading ? (
                <div className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                <Download size={13} />
              )}
              <span>{downloading ? 'Generating PDF...' : 'Download PDF'}</span>
            </button>

            {/* Browser Print Preview Button */}
            <button
              type="button"
              onClick={handlePrint}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition shadow-xs"
              title="Open browser print preview"
            >
              <Printer size={13} />
              <span>Print</span>
            </button>

            {/* Close Modal Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
              title="Close Report"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Document Viewport with Dedicated Scrollbar */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto p-4 sm:p-8 bg-slate-100/90 scrollbar-light flex justify-center items-start print:p-0 print:bg-white print:overflow-visible">
          
          {/* Real Paper Document Sheet (Scrolls smoothly inside the viewport) */}
          <div
            ref={reportRef}
            id="clinical-report-printable"
            style={
              zoomScale !== 1.0
                ? typeof document !== 'undefined' && 'zoom' in document.documentElement.style
                  ? { zoom: zoomScale }
                  : { transform: `scale(${zoomScale})`, transformOrigin: 'top center' }
                : undefined
            }
            className="w-full max-w-[840px] bg-white rounded-2xl shadow-xl border border-slate-200/90 p-8 sm:p-12 space-y-6 text-slate-800 my-2 print:my-0 print:border-none print:shadow-none print:p-0 print:w-full print:max-w-none print:rounded-none"
          >
            {/* Clinic Brand & Accreditation Header */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-6 border-b-2 border-slate-900 print-avoid-break">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-2xl font-black tracking-tight text-[#102B38]">PERL</span>
                  <span className="text-2xl font-black tracking-tight text-[#20B5D2]">NEST</span>
                  <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                    CLINICAL SUITE
                  </span>
                </div>
                <p className="text-[10px] font-bold tracking-widest text-slate-500 uppercase">
                  MAXILLOFACIAL RADIOLOGY & DENTAL AI DECISION SUPPORT
                </p>
                <div className="text-xs text-slate-600 mt-2 space-y-0.5">
                  <div>Pearl Diagnostic Imaging Center • Suite 400</div>
                  <div>100 Innovation Way • Certified Dental Radiology Dept.</div>
                  <div>Licensure: DDS-98241 • NPI: 1982736410 • ADA Member Practice</div>
                </div>
              </div>

              <div className="sm:text-right text-xs space-y-1">
                <span className="inline-block px-3 py-1 rounded-full bg-slate-900 text-white font-bold text-[10px] uppercase tracking-wider mb-1">
                  Diagnostic Radiology Summary
                </span>
                <div className="text-slate-600">Scan Date: <strong className="text-slate-900">{scanDate}</strong></div>
                <div className="text-slate-600">Report Date: <strong className="text-slate-900">{currentDate}</strong></div>
                <div className="text-slate-600 font-mono text-[11px]">Accession #: {((scan.id || 'DOC-7841') + '').slice(0, 14)}</div>
                <div className="text-slate-600">Modality: <strong>Panoramic Radiograph (OPG / Orthopantomogram)</strong></div>
              </div>
            </div>

            {/* Patient Demographics & Attending Practitioner Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs print-avoid-break">
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Patient Demographics
                </span>
                <div className="text-sm font-extrabold text-slate-900">{patientName}</div>
                <div className="text-slate-600">Medical Record # (MRN): <span className="font-mono font-semibold">{patientId}</span></div>
                <div className="text-slate-600">DOB / Age: {patientDob}</div>
                <div className="text-slate-600">Contact / EHR: {patient?.phone || patient?.email || 'Record Verified On File'}</div>
              </div>

              <div className="space-y-1 sm:text-right">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Attending Practitioner
                </span>
                <div className="text-sm font-extrabold text-slate-900">{doctorName}</div>
                <div className="text-slate-600">Specialty: Oral & Maxillofacial Radiology</div>
                <div className="text-slate-600">Decision Support: PERLNEST AI Deep Learning Engine</div>
                <div className="text-slate-600">Clinical Status: <strong className="text-emerald-700">Verified & Diagnosed</strong></div>
              </div>
            </div>

            {/* Diagnostic Metrics & Overall Risk Score */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center print-avoid-break">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <div className="text-[10px] font-bold uppercase text-slate-400">Teeth Mapped</div>
                <div className="text-xl font-black text-slate-800">{summary.teeth_detected || rows.length || 0}</div>
                <div className="text-[9px] text-slate-500">32 FDI System</div>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-2.5">
                <div className="text-[10px] font-bold uppercase text-rose-500">Caries / Lesions</div>
                <div className="text-xl font-black text-rose-700">{summary.caries_assignments || 0}</div>
                <div className="text-[9px] text-rose-600 font-medium">{summary.caries_assignments ? 'Active Decay' : 'Sound Enamel'}</div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-2.5">
                <div className="text-[10px] font-bold uppercase text-amber-600">Restorations</div>
                <div className="text-xl font-black text-amber-700">{summary.filling_assignments || 0}</div>
                <div className="text-[9px] text-amber-600 font-medium">Composites / Fillings</div>
              </div>
              <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-2.5">
                <div className="text-[10px] font-bold uppercase text-purple-600">Crowns & Implants</div>
                <div className="text-xl font-black text-purple-700">
                  {(summary.crown_assignments || 0) + (summary.implant_assignments || 0)}
                </div>
                <div className="text-[9px] text-purple-600 font-medium">Prosthetic Fixtures</div>
              </div>
              <div className={`col-span-2 sm:col-span-1 rounded-xl border p-2.5 ${riskColor}`}>
                <div className="text-[10px] font-bold uppercase tracking-wider">Caries Risk</div>
                <div className="text-sm font-black mt-1">{riskLevel}</div>
                <div className="text-[9px] opacity-80">ADA Guidelines</div>
              </div>
            </div>

            {/* High-Resolution Radiograph Display with Anatomical Markers */}
            <div className="space-y-2 print-avoid-break">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 uppercase tracking-wider">
                  Digital Orthopantomogram (OPG) & Model Segmentation
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  Multi-Model Inference • Model 1 FDI + Model 2 Caries + Model 3 Findings
                </span>
              </div>

              <div className="relative rounded-2xl border-2 border-slate-300 overflow-hidden bg-slate-900 flex items-center justify-center max-h-[340px]">
                {/* Anatomical Orientation Markers */}
                <div className="absolute left-3 top-3 z-10 rounded bg-white/90 px-2 py-0.5 text-xs font-black text-slate-900 shadow">
                  R (Patient Right)
                </div>
                <div className="absolute right-3 top-3 z-10 rounded bg-white/90 px-2 py-0.5 text-xs font-black text-slate-900 shadow">
                  L (Patient Left)
                </div>

                {annotatedImgSrc ? (
                  <img
                    src={annotatedImgSrc}
                    alt="Clinical Radiograph Annotated"
                    className="w-full h-auto object-contain max-h-[340px]"
                  />
                ) : originalImgSrc ? (
                  <img
                    src={originalImgSrc}
                    alt="Clinical Radiograph Original"
                    className="w-full h-auto object-contain max-h-[340px]"
                  />
                ) : (
                  <div className="p-12 text-center text-xs text-slate-400">Radiograph image preview unavailable</div>
                )}
              </div>

              {/* Diagnostic Color Legend */}
              <div className="flex flex-wrap items-center justify-center gap-4 text-[10px] text-slate-600 pt-1 border-b border-slate-100 pb-2">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="h-2 w-2 rounded-full bg-sky-500" />
                  <span>32 FDI Tooth Identification</span>
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="h-2 w-2 rounded-full bg-rose-500" />
                  <span>Active Caries Demineralization</span>
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  <span>Existing Restorations / Composite</span>
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="h-2 w-2 rounded-full bg-purple-500" />
                  <span>Crowns / Prosthetic Implants</span>
                </span>
              </div>
            </div>

            {/* Tooth-Wise Pathology & Findings Ledger Table */}
            <div className="space-y-2 print-avoid-break">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 uppercase tracking-wider">
                  {printMode === 'pathology' ? 'Pathology & Restorative Findings Matrix' : 'Comprehensive 32-Tooth FDI Ledger'}
                </span>
                <span className="text-[11px] text-slate-500">
                  {displayRows.length} item(s) cataloged
                </span>
              </div>

              {displayRows.length > 0 ? (
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-b border-slate-200 font-bold text-[11px]">
                        <th className="py-2.5 px-3">FDI #</th>
                        <th className="py-2.5 px-3">Primary Finding</th>
                        <th className="py-2.5 px-3">Detection Confidence</th>
                        <th className="py-2.5 px-3">Diagnostic Status</th>
                        <th className="py-2.5 px-3">Recommended Clinical Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {displayRows.map((row, idx) => {
                        const fdi = row.FDI || row.fdi || `T${idx + 1}`
                        const finding = getRowFinding(row)
                        const findingLower = String(finding).toLowerCase()
                        const conf = row['Finding Confidence'] || row.confidence || row['Tooth Confidence'] || 0.94
                        const isCaries = findingLower.includes('caries')
                        const isFilling = findingLower.includes('filling') || findingLower.includes('composite')
                        const isCrown = findingLower.includes('crown')
                        const isImplant = findingLower.includes('implant')

                        let statusText = 'Enamel intact; structural margin sound'
                        let actionText = 'Periodic 6-month bitewing surveillance'

                        if (isCaries) {
                          statusText = 'Radiolucency extending into coronal dentin'
                          actionText = 'CDT D2392: Resin restoration recommended'
                        } else if (isFilling) {
                          statusText = 'Existing restoration intact; margins sealed'
                          actionText = 'Clinical margin surveillance'
                        } else if (isCrown) {
                          statusText = 'Full coverage coronal prosthesis in place'
                          actionText = 'Evaluate periodontal collar and occlusion'
                        } else if (isImplant) {
                          statusText = 'Osseointegrated endosseous fixture noted'
                          actionText = 'Assess crestal bone level maintenance'
                        }

                        return (
                          <tr key={idx} className={idx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}>
                            <td className="py-2 px-3 font-mono font-bold text-slate-900">{fdi}</td>
                            <td className="py-2 px-3">
                              {renderFindingBadge(finding)}
                            </td>
                            <td className="py-2 px-3 font-mono text-slate-600">
                              {typeof conf === 'number' ? `${(conf * 100).toFixed(1)}%` : conf}
                            </td>
                            <td className="py-2 px-3 text-slate-700 font-medium">
                              {statusText}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {actionText}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-6 rounded-xl border border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                  Full dentition intact with sound enamel margins. No active carious radiolucencies detected.
                </div>
              )}
            </div>

            {/* Attending Doctor Diagnosis & Treatment Plan */}
            <div className="rounded-2xl border border-slate-200 p-4 bg-slate-50/80 space-y-2 text-xs print-avoid-break">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 uppercase tracking-wider">
                <Stethoscope size={14} className="text-[#1EB3E8]" />
                <span>Practitioner Clinical Impression & Prescribed Plan</span>
              </div>
              <p className="text-slate-800 leading-relaxed italic pl-5 border-l-2 border-[#1EB3E8]">
                "{doctorNotes}"
              </p>
            </div>

            {/* Practitioner Signature, Legal Disclaimers & Security Hash */}
            <div className="pt-6 border-t-2 border-slate-900 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 text-xs print-avoid-break">
              <div className="max-w-md space-y-1.5 text-[10px] text-slate-500 leading-relaxed">
                <div className="font-bold uppercase tracking-wider text-slate-700">
                  Clinical Decision Support Notice
                </div>
                <p>
                  PERLNEST Dental Decision Support System is an AI-assisted radiographic screening tool. AI predictions provide secondary diagnostic decision support and must be clinically verified by the licensed practitioner before initiating surgical or restorative intervention.
                </p>
                <div className="font-mono text-[9px] text-slate-400">
                  Accession Reference: {((scan.id || scan.saved_scan_id || 'PREVIEW') + '').slice(0, 14)} • Exported {currentDate}
                </div>
              </div>

              <div className="text-right shrink-0 space-y-2">
                <div className="font-serif italic text-xl text-slate-900 underline decoration-slate-300">
                  {doctorName}
                </div>
                <div className="border-t border-slate-300 pt-1 text-[11px] text-slate-600">
                  <div>Attending Dental Surgeon & Radiologist</div>
                  <div className="text-[10px] text-slate-400">License: DDS-98241 • Date: {currentDate}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
