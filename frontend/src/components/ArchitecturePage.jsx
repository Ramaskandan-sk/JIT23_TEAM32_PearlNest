import React from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Layers,
  Cpu,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Database,
  Binary
} from 'lucide-react'

export default function ArchitecturePage() {
  const steps = [
    {
      num: '01',
      title: 'Tooth Detection & FDI Numbering',
      model: 'YOLOv8n Object Detection',
      classes: '32 FDI permanent tooth classes (11–48)',
      description:
        'Detects individual tooth bounding boxes across the panoramic radiograph and classifies each tooth into the international two-digit FDI notation.',
    },
    {
      num: '02',
      title: 'Caries Segmentation',
      model: 'YOLOv8n-Seg Instance Segmentation',
      classes: '1 class (Caries)',
      description:
        'Generates precise polygon segmentation masks delineating carious lesions across enamel and dentin structures.',
    },
    {
      num: '03',
      title: 'Dental Findings Segmentation',
      model: 'YOLOv8n-Seg Instance Segmentation',
      classes: '5 classes (Implant, Filling, Composite, Amalgam, Crown)',
      description:
        'Segments restorative and prosthetic structures. Multiple manufacturer-specific implant labels from Dataset 3 were consolidated into a single unified Implant class.',
    },
    {
      num: '04',
      title: 'Tooth-Wise Spatial IoU Fusion',
      model: 'Geometric Overlap Heuristic',
      classes: 'Overlap Threshold ≥ 0.15',
      description:
        'Calculates intersection-over-tooth area between segmentation masks and Model 1 tooth bounding boxes. Assigns each finding exclusively to the tooth with the greatest overlap.',
    },
  ]

  return (
    <div className="py-8 px-6 sm:px-10 lg:px-12 max-w-7xl mx-auto space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-3 py-0.5 text-xs font-semibold text-sky-700 mb-2">
            <Cpu size={13} className="text-sky-500" />
            <span>Multi-Model Computer Vision</span>
          </div>
          <h1 className="text-3xl font-extrabold uppercase tracking-tight text-slate-900">
            System Architecture & Scope
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            Technical specifications, multi-model execution flow, and methodological scope of the PERLNEST AI pipeline.
          </p>
        </div>

        <Link
          to="/studio"
          className="inline-flex items-center gap-2 rounded-full bg-[#1EB3E8] px-6 py-2.5 text-xs font-semibold text-white shadow-md shadow-sky-500/20 hover:bg-[#189ECE] transition"
        >
          <span>Launch AI Studio</span>
          <ArrowRight size={14} />
        </Link>
      </div>

      {/* Overview Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm space-y-4">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-0.5 text-[11px] font-mono text-sky-700 font-bold">
          Deep Dental AI Research System
        </div>
        <h2 className="text-2xl font-bold text-slate-900">
          Structured Multi-Model Radiographic Analysis
        </h2>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-600 max-w-3xl">
          PERLNEST integrates three separately trained YOLO deep learning models into a cohesive tooth-wise analysis pipeline. Instead of presenting disconnected detections, the system computes spatial mask-to-box intersection to assign pathology and restorative findings directly to identified FDI tooth numbers.
        </p>
      </div>

      {/* Sequential Pipeline Steps */}
      <div className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
          Four-Stage Inference Sequence
        </h3>
        <div className="grid gap-6 md:grid-cols-2">
          {steps.map((s) => (
            <div
              key={s.num}
              className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm flex gap-5 hover:shadow-md transition"
            >
              <div className="text-2xl font-bold text-sky-600 font-mono shrink-0">
                {s.num}
              </div>
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-sm font-bold text-slate-900">{s.title}</h4>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-mono text-slate-600 border border-slate-200">
                    {s.model}
                  </span>
                </div>
                <div className="text-[11px] text-sky-600 font-mono font-semibold">{s.classes}</div>
                <p className="text-xs text-slate-600 leading-relaxed">{s.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Fusion Rules & Technical Constraints */}
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm space-y-5">
        <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
          Spatial Fusion Specification
        </h3>
        <div className="grid gap-6 sm:grid-cols-3 text-xs">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-2">
            <div className="font-bold text-slate-900">Deduplication</div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              Duplicate Model 1 FDI tooth detections are resolved by retaining the candidate with the highest detection confidence.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-2">
            <div className="font-bold text-slate-900">Best-Match Assignment</div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              Each segmented mask is mapped strictly to the single tooth bounding box exhibiting maximum pixel overlap (minimum 15% overlap required).
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-2">
            <div className="font-bold text-slate-900">Multi-Finding Support</div>
            <p className="text-slate-600 text-[11px] leading-relaxed">
              Distinct finding classes (e.g. an implant and a crown) may attach to the same FDI tooth, but duplicate findings of the same class are filtered.
            </p>
          </div>
        </div>
      </div>

      {/* Methodological Limitations */}
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
          Methodological Limitations
        </h3>
        <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
          <p>
            • <strong className="text-slate-900 font-semibold">Independent Training Distributions: </strong>
            The three models were trained on separate datasets with differing annotation protocols. Pipeline outputs are engineering associations, not unified multi-task predictions.
          </p>
          <p>
            • <strong className="text-slate-900 font-semibold">Heuristic Association: </strong>
            Mask-to-box overlap is a geometric association rule designed for structured reporting, not a certified clinical validation technique.
          </p>
          <p>
            • <strong className="text-slate-900 font-semibold">Intended Scope: </strong>
            PERLNEST is built as a clinical decision-support platform for dental imaging workflows, augmenting dentist chart review rather than replacing licensed examination.
          </p>
        </div>
      </div>

      {/* Clinical Decision-Support Disclaimer */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-600 flex items-start gap-3">
        <ShieldCheck size={18} className="text-slate-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-slate-900 font-semibold">Clinical Decision-Support Notice: </strong>
          PERLNEST provides multi-model deep learning assistance for panoramic dental radiography. Model predictions and tooth-wise assignments support clinician triage and must be verified by a licensed dental practitioner before final diagnosis or treatment.
        </div>
      </div>
    </div>
  )
}

