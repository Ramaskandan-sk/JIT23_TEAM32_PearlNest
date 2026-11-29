import React from 'react'
import { Link } from 'react-router-dom'
import {
  ShieldCheck,
  CheckCircle2,
  Award,
  BookOpen,
  Cpu,
  Users,
  Globe,
  Sparkles,
  ArrowRight
} from 'lucide-react'
import PearlLogo from './PearlLogo'

export default function AboutPage() {
  return (
    <div className="space-y-20 py-10 px-6 sm:px-10 lg:px-12 max-w-7xl mx-auto">
      {/* Hero Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-3.5 py-1 text-xs font-semibold text-sky-700">
          <Award size={13} className="text-sky-500" />
          <span>The Global Standard in Dental AI</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-slate-900">
          Elevating Dental Care with Precision Intelligence
        </h1>
        <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
          PERLNEST was founded on the conviction that computer vision can bring unprecedented diagnostic consistency, accuracy, and patient trust to dentistry worldwide.
        </p>
      </div>

      {/* Mission & Vision Bento */}
      <div className="grid md:grid-cols-3 gap-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 space-y-3 shadow-sm">
          <div className="text-sky-600 font-mono font-bold text-lg">01 · Mission</div>
          <h3 className="text-xl font-bold text-slate-900">Clinical Accuracy</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Eliminate missed early decay and ensure that every patient receives prompt, accurate, and objective dental evaluations supported by neural networks.
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 space-y-3 shadow-sm">
          <div className="text-sky-600 font-mono font-bold text-lg">02 · Transparency</div>
          <h3 className="text-xl font-bold text-slate-900">Patient Understanding</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Bridge the communication gap between clinician and patient through intuitive, color-coded radiograph overlays that make tooth findings visible and clear.
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 space-y-3 shadow-sm">
          <div className="text-sky-600 font-mono font-bold text-lg">03 · Standards</div>
          <h3 className="text-xl font-bold text-slate-900">Universal FDI Care</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Adopt international two-digit FDI tooth notation across all 32 human teeth, enabling seamless records interoperability and global clinical utility.
          </p>
        </div>
      </div>

      {/* The Science & Data Rigor */}
      <section className="rounded-3xl border border-slate-200 bg-white p-8 sm:p-12 shadow-sm space-y-8">
        <div className="max-w-2xl space-y-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-sky-600 font-mono">Scientific Foundation</span>
          <h2 className="text-3xl font-extrabold text-slate-900">Trained on Tens of Thousands of Expert Annotations</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Our multi-model deep learning system was developed using large-scale panoramic radiograph datasets, rigorously split into train, validation, and held-out test distributions.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-3xl font-extrabold font-mono text-slate-900">32</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">FDI Tooth Classes</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Quadrants 11 through 48</div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-3xl font-extrabold font-mono text-rose-600">98.1%</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">Caries Precision</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Test validation split</div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-3xl font-extrabold font-mono text-sky-600">3</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">Parallel YOLO Networks</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Detection & segmentation</div>
          </div>

          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-3xl font-extrabold font-mono text-emerald-600">&lt; 800ms</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">Chairside Inference</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Real-time edge processing</div>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <div className="rounded-3xl border border-slate-200 bg-gradient-to-r from-sky-50 via-white to-sky-50 p-8 sm:p-12 text-center space-y-6">
        <h3 className="text-2xl font-bold text-slate-900">Experience PERLNEST in Action</h3>
        <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto">
          Explore our interactive AI Studio, review dental performance benchmarks, or access your clinical dental records.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/studio"
            className="rounded-full bg-sky-500 px-7 py-3 text-xs font-semibold text-white shadow-md shadow-sky-500/20 hover:bg-sky-400 transition"
          >
            Launch AI Studio
          </Link>
          <Link
            to="/contact"
            className="rounded-full border border-slate-300 bg-white px-7 py-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition"
          >
            Contact Team
          </Link>
        </div>
      </div>
    </div>
  )
}

