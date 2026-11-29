import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ScanLine,
  Activity,
  Layers,
  ShieldCheck,
  CheckCircle2,
  Stethoscope,
  Smile,
  BarChart3,
  BookOpen,
  ChevronRight,
  Database,
  Sparkles,
  Check,
  Zap,
  Globe
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import HeroRadiographCard from './HeroRadiographCard'

export default function LandingPage() {
  const { user } = useAuth()
  const [splitPosition, setSplitPosition] = useState(50)

  return (
    <div className="w-full overflow-hidden bg-white text-slate-800 font-sans">
      {/* ========================================================================= */}
      {/* 1. HERO SECTION (Exact visual match to Pearl reference image)              */}
      {/* ========================================================================= */}
      <section className="relative min-h-[580px] sm:min-h-[660px] bg-gradient-to-b from-sky-50/60 via-[#FCFDFF] to-white px-6 sm:px-10 lg:px-16 pt-10 sm:pt-16 pb-20">
        {/* Soft, luminous cyan atmospheric glow behind hero */}
        <div className="absolute top-1/3 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[350px] bg-cyan-400/15 blur-[120px] rounded-full pointer-events-none" />
        <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-[600px] h-[400px] bg-sky-300/20 blur-[130px] rounded-full pointer-events-none" />

        <div className="mx-auto max-w-7xl">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Column: Bold Headline & Call to Action (Matches Reference) */}
            <div className="lg:col-span-5 space-y-7 text-left">
              {/* Bold Uppercase Headline */}
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold uppercase tracking-tight text-slate-900 leading-[1.08]">
                Elevating Dental<br />
                Care With{' '}
                <span className="bg-gradient-to-r from-[#8F53FF] via-[#388BFD] to-[#00C0DE] bg-clip-text text-transparent">
                  AI
                </span>
              </h1>

              {/* Tagline / Subtitle */}
              <p className="max-w-md text-base sm:text-lg text-slate-600 leading-relaxed font-normal">
                The global standard in dental artificial intelligence. Instant 32-tooth FDI classification, real-time caries segmentation, and automated electronic health records.
              </p>

              {/* Action Buttons: Sky Blue Pill 'Launch AI Studio' + Portal Links */}
              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link
                  to="/studio"
                  className="inline-flex items-center justify-center rounded-full bg-[#1EB3E8] px-8 py-3.5 text-sm font-semibold text-white shadow-md shadow-sky-500/20 transition hover:bg-[#189ECE] active:scale-95"
                >
                  <span>Launch AI Studio</span>
                </Link>

                {!user && (
                  <>
                    <Link
                      to="/login?role=doctor"
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white/80 backdrop-blur-sm px-6 py-3.5 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:text-slate-900 shadow-sm"
                    >
                      <Stethoscope size={15} className="text-sky-500" />
                      <span>Doctor Portal</span>
                    </Link>

                    <Link
                      to="/login?role=patient"
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white/80 backdrop-blur-sm px-6 py-3.5 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:text-slate-900 shadow-sm"
                    >
                      <Smile size={15} className="text-emerald-500" />
                      <span>Patient Portal</span>
                    </Link>
                  </>
                )}
              </div>

              {/* Clinical Verification Banner */}
              <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-emerald-800 font-semibold">
                  <ShieldCheck size={12} className="text-emerald-600" />
                  <span>PERLNEST Clinical Decision Support • 256-Bit Encrypted EHR</span>
                </span>
              </div>
            </div>

            {/* Right Column: Floating Radiograph Card with Overlays & Wireframe */}
            <div className="lg:col-span-7">
              <HeroRadiographCard />
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 2. DEEP NAVY TECH SECTION (The high-contrast transition at bottom)         */}
      {/* ========================================================================= */}
      <section id="technology" className="relative bg-[#070D18] text-white px-6 sm:px-10 lg:px-16 py-24 sm:py-32">
        <div className="mx-auto max-w-7xl space-y-24">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-sky-400 font-mono">
              Clinical Intelligence Suite
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
              The Clear Difference in Dental Detection
            </h2>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              Automated computer vision trained on tens of thousands of radiographically validated tooth instances.
            </p>
          </div>

          {/* 3 YOLO Deep Learning Models Bento Grid */}
          <div className="grid gap-6 md:grid-cols-3">
            {/* Card 1: Model 1 */}
            <div className="rounded-2xl border border-slate-800 bg-[#0E1524] p-8 space-y-4 hover:border-slate-700 transition flex flex-col justify-between">
              <div className="space-y-3">
                <div className="h-11 w-11 rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20 flex items-center justify-center">
                  <ScanLine size={22} />
                </div>
                <h3 className="text-xl font-bold text-white">FDI Tooth Identification</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Isolates every individual tooth across maxillary and mandibular arches, mapping quadrants 11 through 48 with automated confidence scoring.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-sky-400 font-mono font-semibold">Model 1 · 32 FDI Classes</span>
                <span className="text-slate-500 font-mono">95.4% Precision</span>
              </div>
            </div>

            {/* Card 2: Model 2 */}
            <div className="rounded-2xl border border-slate-800 bg-[#0E1524] p-8 space-y-4 hover:border-slate-700 transition flex flex-col justify-between">
              <div className="space-y-3">
                <div className="h-11 w-11 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center justify-center">
                  <Activity size={22} />
                </div>
                <h3 className="text-xl font-bold text-white">Caries Segmentation</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Identifies interproximal and occlusal carious lesions with polygon segmentations, distinguishing enamel decay from deep dentin involvement.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-rose-400 font-mono font-semibold">Model 2 · YOLOv8n-Seg</span>
                <span className="text-slate-500 font-mono">98.1% Precision</span>
              </div>
            </div>

            {/* Card 3: Model 3 */}
            <div className="rounded-2xl border border-slate-800 bg-[#0E1524] p-8 space-y-4 hover:border-slate-700 transition flex flex-col justify-between">
              <div className="space-y-3">
                <div className="h-11 w-11 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20 flex items-center justify-center">
                  <Layers size={22} />
                </div>
                <h3 className="text-xl font-bold text-white">Findings & Restorations</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Detects and classifies dental implants, amalgam/composite fillings, and crown prosthetics to reconstruct complete dental charts.
                </p>
              </div>
              <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-purple-400 font-mono font-semibold">Model 3 · 5 Classes</span>
                <span className="text-slate-500 font-mono">73.3% Precision</span>
              </div>
            </div>
          </div>

          {/* Interactive Split-Wipe Radiograph Visualizer */}
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-sky-400 font-mono">
                  Interactive Technology Demo
                </span>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  Drag to Reveal Neural Network Inference
                </h3>
              </div>
              <div className="text-xs text-slate-400 font-mono">
                Wipe position: <span className="text-sky-400 font-bold">{splitPosition}%</span>
              </div>
            </div>

            {/* Wipe Container */}
            <div className="relative h-[340px] sm:h-[480px] md:h-[560px] w-full overflow-hidden rounded-3xl border border-slate-800 bg-black shadow-2xl select-none">
              {/* Base Image: Grayscale Raw Panoramic X-Ray */}
              <img
                src="/sample_xray.jpg"
                alt="Panoramic Dental X-Ray"
                className="absolute inset-0 h-full w-full object-cover filter contrast-[1.1] brightness-[0.75]"
              />

              {/* Overlaid Image: Annotated AI Findings with Clip Path */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 0 0 ${splitPosition}%)` }}
              >
                <img
                  src="/sample_xray.jpg"
                  alt="AI Annotated Dental Radiograph"
                  className="absolute inset-0 h-full w-full object-cover filter contrast-[1.2] brightness-[0.85]"
                />

                {/* SVG Overlays */}
                <svg className="absolute inset-0 h-full w-full pointer-events-none" viewBox="0 0 1000 625" preserveAspectRatio="none">
                  {/* Glowing Tooth Boxes and Findings */}
                  <rect x="180" y="240" width="110" height="230" fill="none" stroke="#22D3EE" strokeWidth="2.5" />
                  <rect x="180" y="220" width="60" height="20" fill="#000" />
                  <text x="185" y="235" fill="#22D3EE" fontSize="13" fontWeight="bold" fontFamily="monospace">16</text>

                  <rect x="300" y="230" width="95" height="240" fill="none" stroke="#22D3EE" strokeWidth="2.5" />
                  <rect x="300" y="210" width="60" height="20" fill="#000" />
                  <text x="305" y="225" fill="#22D3EE" fontSize="13" fontWeight="bold" fontFamily="monospace">15</text>

                  <circle cx="230" cy="360" r="18" fill="rgba(244, 63, 94, 0.45)" stroke="#F43F5E" strokeWidth="2" />
                  <circle cx="340" cy="370" r="14" fill="rgba(56, 189, 248, 0.45)" stroke="#38BDF8" strokeWidth="2" />

                  <rect x="680" y="230" width="110" height="230" fill="none" stroke="#22D3EE" strokeWidth="2.5" />
                  <rect x="680" y="210" width="60" height="20" fill="#000" />
                  <text x="685" y="225" fill="#22D3EE" fontSize="13" fontWeight="bold" fontFamily="monospace">26</text>

                  <circle cx="730" cy="350" r="20" fill="rgba(244, 63, 94, 0.45)" stroke="#F43F5E" strokeWidth="2" />
                </svg>

                {/* Badge on Right */}
                <div className="absolute top-4 right-4 rounded-full bg-cyan-500/20 border border-cyan-400/30 px-3 py-1 text-[11px] font-mono text-cyan-300 backdrop-blur-md">
                  PERLNEST AI Segmentations
                </div>
              </div>

              {/* Badge on Left */}
              <div className="absolute top-4 left-4 rounded-full bg-black/60 border border-slate-700 px-3 py-1 text-[11px] font-mono text-slate-300 backdrop-blur-md">
                Raw Grayscale X-Ray
              </div>

              {/* Slider Line & Thumb */}
              <div
                className="absolute top-0 bottom-0 z-30 w-1 bg-white shadow-[0_0_12px_rgba(255,255,255,0.8)]"
                style={{ left: `${splitPosition}%` }}
              >
                <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-8 w-8 rounded-full bg-white text-slate-900 shadow-xl flex items-center justify-center font-bold text-xs cursor-ew-resize">
                  ⇆
                </div>
              </div>

              {/* Invisible Full Slider Input */}
              <input
                type="range"
                min="0"
                max="100"
                value={splitPosition}
                onChange={(e) => setSplitPosition(Number(e.target.value))}
                className="absolute inset-0 z-40 opacity-0 cursor-ew-resize w-full h-full"
                aria-label="Split wipe position"
              />
            </div>
          </div>

          {/* Clinician Portal & Patient Engagement Bento */}
          <div className="grid gap-6 md:grid-cols-2">
            {/* Doctor Portal Showcase */}
            <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0F1B2E] to-[#0A101C] p-8 space-y-5 hover:border-sky-500/50 transition">
              <div className="flex items-center justify-between">
                <div className="h-12 w-12 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30 flex items-center justify-center">
                  <Stethoscope size={24} />
                </div>
                <span className="rounded-full bg-sky-500/10 border border-sky-500/30 px-3 py-1 text-xs font-semibold text-sky-300">
                  Doctor Clinical Suite
                </span>
              </div>

              <h3 className="text-2xl font-bold text-white">Practitioner Portal & EHR</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Connect radiographs directly to verified patient electronic health records (EHR). Review tooth-wise FDI findings, record diagnostic notes, and formulate chairside treatment plans with AI consensus.
              </p>

              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-sky-400" />
                  <span>Integrated patient directory and scan history ledger</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-sky-400" />
                  <span>Clinical notes editor synced to patient profiles</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-sky-400" />
                  <span>Multi-finding overlap association (caries, fillings, implants)</span>
                </li>
              </ul>

              <div className="pt-4 flex items-center justify-between">
                <Link
                  to="/doctor/dashboard"
                  className="inline-flex items-center gap-2 rounded-full bg-sky-500 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-400 transition"
                >
                  <span>Enter Doctor Portal</span>
                  <ArrowRight size={13} />
                </Link>
                <span className="text-[11px] font-mono text-slate-400">Clinician Portal</span>
              </div>
            </div>

            {/* Patient Portal Showcase */}
            <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0C1E1B] to-[#071311] p-8 space-y-5 hover:border-emerald-500/50 transition">
              <div className="flex items-center justify-between">
                <div className="h-12 w-12 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
                  <Smile size={24} />
                </div>
                <span className="rounded-full bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-300">
                  Patient Health Records
                </span>
              </div>

              <h3 className="text-2xl font-bold text-white">Patient Transparency Portal</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Enable patients to clearly see their dental health, view high-definition panoramic scans, understand doctor diagnosis remarks, and submit radiographs for clinical evaluation.
              </p>

              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-400" />
                  <span>Clear tooth status metrics (decay alerts vs healthy restorations)</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-400" />
                  <span>Direct submission of dental radiographs from home</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-400" />
                  <span>Personalized dentist instructions and prevention advice</span>
                </li>
              </ul>

              <div className="pt-4 flex items-center justify-between">
                <Link
                  to="/patient/dashboard"
                  className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 transition"
                >
                  <span>Enter Patient Portal</span>
                  <ArrowRight size={13} />
                </Link>
                <span className="text-[11px] font-mono text-slate-400">Patient Portal</span>
              </div>
            </div>
          </div>

          {/* Testimonial Banner */}
          <div className="rounded-2xl border border-slate-800 bg-[#0A101C] p-8 sm:p-12 text-center max-w-4xl mx-auto space-y-4">
            <div className="flex justify-center gap-1 text-amber-400">
              {'★★★★★'.split('').map((s, i) => (
                <span key={i} className="text-lg">{s}</span>
              ))}
            </div>
            <blockquote className="text-base sm:text-xl font-medium text-slate-200 leading-relaxed italic">
              "PERLNEST has elevated the diagnostic consistency across our entire dental group. The clarity of caries segmentation and automated tooth numbering builds immediate trust with patients."
            </blockquote>
            <div className="pt-2">
              <div className="font-bold text-white text-sm">Dr. Marcus Vance, DDS</div>
              <div className="text-xs text-slate-400">Clinical Director, Advanced Dental Group & Research Fellow</div>
            </div>
          </div>

          {/* Get Started / Studio CTA */}
          <div id="contact" className="rounded-2xl border border-slate-800 bg-gradient-to-r from-[#0C1525] via-[#0D182A] to-[#0A121E] p-8 sm:p-12">
            <div className="max-w-2xl mx-auto text-center space-y-5">
              <span className="text-xs font-semibold uppercase tracking-wider text-sky-400 font-mono">Get Started Today</span>
              <h3 className="text-3xl font-extrabold text-white">Bring PERLNEST AI to Your Practice</h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Experience how chairside AI detection and automated electronic health records can streamline your dental operations.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/studio"
                  className="inline-flex items-center gap-2 rounded-full bg-[#1EB3E8] px-8 py-3.5 text-sm font-semibold text-white shadow-md shadow-sky-500/20 transition hover:bg-[#189ECE] active:scale-95"
                >
                  <span>Launch AI Studio</span>
                  <ArrowRight size={15} />
                </Link>
                {!user ? (
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/80 px-7 py-3.5 text-sm font-semibold text-white hover:bg-slate-800 transition"
                  >
                    <span>Sign In to Portal</span>
                  </Link>
                ) : (
                  <Link
                    to={user.role === 'doctor' ? '/doctor/dashboard' : '/patient/dashboard'}
                    className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/80 px-7 py-3.5 text-sm font-semibold text-white hover:bg-slate-800 transition"
                  >
                    <span>My {user.role === 'doctor' ? 'Doctor Portal' : 'Patient Portal'}</span>
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Decision Support Disclaimer */}
          <div className="rounded-xl border border-slate-800 bg-[#0A0E17] p-4 text-xs text-slate-400 flex items-start gap-3">
            <ShieldCheck size={18} className="text-slate-400 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong className="text-slate-200 font-medium">Clinical Decision Support Notice: </strong> PERLNEST is an AI-assisted radiographic screening platform for panoramic dental radiography. Model predictions and tooth-wise assignments provide clinical decision support and must be confirmed by a licensed dental professional.
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
