import React from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, Database, ArrowRight, Heart } from 'lucide-react'
import PearlLogo from './PearlLogo'

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-[#070D18] text-white pt-16 pb-12 px-6 sm:px-10 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4 pb-12 border-b border-slate-800">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="inline-block">
              <PearlLogo className="h-9 text-white" dark={true} />
            </Link>
            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              PERLNEST is an advanced dental artificial intelligence system. Our multi-model computer vision software detects pathology, classifies restorative dentistry, and streamlines dental practice workflows.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
              <a href="mailto:solutions@perlnest.ai" className="text-sky-400 hover:text-sky-300 hover:underline transition">
                solutions@perlnest.ai
              </a>
              <span className="text-slate-600">•</span>
              <a href="tel:+18884673275" className="text-sky-400 hover:text-sky-300 hover:underline transition">
                +1 (888) 467-3275
              </a>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-medium text-emerald-400">
              <ShieldCheck size={13} className="text-emerald-400 shrink-0" />
              <span>HIPAA Compliant • 256-Bit Encrypted Clinical Cloud</span>
            </div>
          </div>

          {/* Links Column 1: Portals & AI Tools */}
          <div className="space-y-3 text-xs">
            <div className="font-semibold text-slate-200 uppercase tracking-wider text-[11px]">Portals & AI Tools</div>
            <ul className="space-y-2 text-slate-400">
              <li><Link to="/studio" className="hover:text-white transition">Interactive AI Studio</Link></li>
              <li><Link to="/doctor/dashboard" className="hover:text-white transition">Doctor Clinical Portal</Link></li>
              <li><Link to="/patient/dashboard" className="hover:text-white transition">Patient Health Records</Link></li>
              <li><Link to="/benchmarks" className="hover:text-white transition">Model Benchmarks</Link></li>
              <li><Link to="/architecture" className="hover:text-white transition">Architecture & Scope</Link></li>
            </ul>
          </div>

          {/* Links Column 2: Company */}
          <div className="space-y-3 text-xs">
            <div className="font-semibold text-slate-200 uppercase tracking-wider text-[11px]">Company</div>
            <ul className="space-y-2 text-slate-400">
              <li><Link to="/about" className="hover:text-white transition">About PERLNEST</Link></li>
              <li><Link to="/contact" className="hover:text-white transition">Contact Us</Link></li>
              <li><Link to="/login" className="hover:text-white transition">Sign In</Link></li>
            </ul>
          </div>
        </div>

        {/* Bottom Disclaimer & Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-sky-400" />
            <span>© {new Date().getFullYear()} PERLNEST Clinical Dental Platform. All rights reserved.</span>
          </div>

          <div className="flex items-center gap-6">
            <span>PERLNEST Clinical Decision Support</span>
            <span className="hidden sm:inline">•</span>
            <span>32-Tooth Universal FDI System</span>
          </div>
        </div>
      </div>
    </footer>
  )
}

