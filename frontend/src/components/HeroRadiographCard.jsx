import React, { useState } from 'react'
import { Sparkles, Activity, Layers, ScanLine, ShieldCheck } from 'lucide-react'

export default function HeroRadiographCard() {
  const [activeLayer, setActiveLayer] = useState('all') // 'all' | 'caries' | 'restoration' | 'raw'

  return (
    <div className="relative group select-none">
      {/* Diffuse Atmospheric Backlight (matches reference image cyan glow) */}
      <div className="absolute -inset-4 bg-gradient-to-r from-sky-300/40 via-cyan-400/30 to-blue-500/20 rounded-3xl blur-3xl pointer-events-none -z-10 opacity-70 group-hover:opacity-90 transition duration-700" />

      {/* Floating Wireframe Accent Frame (matches reference image top-right offset line art) */}
      <div className="absolute -top-3.5 -right-3.5 w-full h-full rounded-2xl border border-slate-700/40 pointer-events-none -z-10 transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1" />

      {/* Main Floating Screen Card with perspective tilt */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-[#0C121E] shadow-2xl transition-all duration-500 hover:shadow-cyan-500/10">
        {/* Subtle glass reflection highlight on the screen */}
        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-white/10 pointer-events-none z-20" />

        {/* Dental Radiograph Display */}
        <div className="relative aspect-[16/10] w-full min-h-[300px] sm:min-h-[380px] bg-black flex items-center justify-center overflow-hidden">
          {/* Base Radiograph Image */}
          <img
            src="/sample_xray.jpg"
            alt="Dental Radiograph with PERLNEST AI Segmentation"
            className="w-full h-full object-cover filter contrast-[1.18] brightness-[0.92]"
          />

          {/* SVG Overlay: High-Precision Segmentations (Cyan Molar Crowns & Coral Caries/Margins) */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
            viewBox="0 0 1000 625"
            preserveAspectRatio="none"
          >
            <defs>
              {/* Cyan Gradient for Crowns & Enamel */}
              <linearGradient id="cyanGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00C0DE" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#0284C7" stopOpacity="0.45" />
              </linearGradient>

              {/* Coral/Pink Gradient for Caries & Margins */}
              <linearGradient id="coralGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FF4D6D" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#C9184A" stopOpacity="0.5" />
              </linearGradient>

              {/* Violet/Indigo Gradient for Restorations */}
              <linearGradient id="violetGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#818CF8" stopOpacity="0.75" />
                <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.45" />
              </linearGradient>

              <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Upper Right Molar Crown Segmentation (Cyan) - Matches reference */}
            {(activeLayer === 'all' || activeLayer === 'restoration') && (
              <g className="transition-opacity duration-300">
                <path
                  d="M 750,55 
                     C 810,60 880,95 915,160 
                     C 930,195 925,245 885,270 
                     C 845,290 775,285 760,250 
                     C 750,225 765,180 755,140 
                     C 745,100 720,70 750,55 Z"
                  fill="url(#cyanGrad)"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                  filter="url(#glow)"
                  className="animate-pulse"
                  style={{ animationDuration: '4s' }}
                />
                <circle cx="840" cy="180" r="3" fill="#FFFFFF" />
                <text x="850" y="184" fill="#E0F2FE" fontSize="13" fontWeight="bold" fontFamily="monospace">
                  FDI 16 · Enamel
                </text>
              </g>
            )}

            {/* Upper Center Interproximal Caries Lesion (Coral Pink) */}
            {(activeLayer === 'all' || activeLayer === 'caries') && (
              <g className="transition-opacity duration-300">
                <path
                  d="M 690,190 
                     C 715,185 735,210 730,240 
                     C 725,265 700,280 680,265 
                     C 665,250 670,205 690,190 Z"
                  fill="url(#coralGrad)"
                  stroke="#FF4D6D"
                  strokeWidth="2.5"
                  filter="url(#glow)"
                />
                <circle cx="705" cy="235" r="3" fill="#FFFFFF" />
                <text x="715" y="239" fill="#FFE4E6" fontSize="12" fontWeight="bold" fontFamily="monospace">
                  Caries (98.1%)
                </text>
              </g>
            )}

            {/* Lower Right Molar Occlusal Restoration & Margin (Cyan & Coral) */}
            {(activeLayer === 'all' || activeLayer === 'restoration') && (
              <g className="transition-opacity duration-300">
                <path
                  d="M 740,360 
                     C 800,345 860,380 910,430 
                     C 935,465 920,530 870,550 
                     C 810,570 760,545 745,490 
                     C 730,440 705,390 740,360 Z"
                  fill="url(#cyanGrad)"
                  stroke="#38BDF8"
                  strokeWidth="2"
                  filter="url(#glow)"
                />
                <text x="820" y="470" fill="#E0F2FE" fontSize="13" fontWeight="bold" fontFamily="monospace">
                  FDI 46 · Molar
                </text>
              </g>
            )}

            {/* Lower Center Cervical Margin (Coral Pink) */}
            {(activeLayer === 'all' || activeLayer === 'caries') && (
              <g className="transition-opacity duration-300">
                <path
                  d="M 580,480 
                     C 630,470 660,500 680,540 
                     C 690,570 660,610 610,615 
                     C 570,620 550,570 560,530 
                     C 565,500 570,485 580,480 Z"
                  fill="url(#coralGrad)"
                  stroke="#FF4D6D"
                  strokeWidth="2"
                  filter="url(#glow)"
                />
                <text x="605" y="560" fill="#FFE4E6" fontSize="12" fontWeight="bold" fontFamily="monospace">
                  Caries Depth D2
                </text>
              </g>
            )}

            {/* Central Molar Restoration (Cyan/Blue) */}
            {(activeLayer === 'all' || activeLayer === 'restoration') && (
              <g className="transition-opacity duration-300">
                <path
                  d="M 550,220 
                     C 575,210 610,230 615,260 
                     C 620,290 590,320 560,315 
                     C 530,310 525,270 535,240 
                     C 540,225 545,222 550,220 Z"
                  fill="url(#cyanGrad)"
                  stroke="#38BDF8"
                  strokeWidth="1.8"
                />
              </g>
            )}
          </svg>

          {/* Interactive Floating Pill Controls */}
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-auto z-20">
            <div className="flex items-center gap-1.5 bg-[#0A0E17]/85 backdrop-blur-md border border-slate-700/60 rounded-full p-1 text-[11px] text-slate-300">
              <button
                type="button"
                onClick={() => setActiveLayer('all')}
                className={`px-3 py-1 rounded-full transition ${
                  activeLayer === 'all' ? 'bg-sky-500 text-white font-medium shadow-sm' : 'hover:text-white'
                }`}
              >
                All Findings
              </button>
              <button
                type="button"
                onClick={() => setActiveLayer('caries')}
                className={`px-3 py-1 rounded-full transition ${
                  activeLayer === 'caries' ? 'bg-rose-500 text-white font-medium shadow-sm' : 'hover:text-white'
                }`}
              >
                Caries (Red)
              </button>
              <button
                type="button"
                onClick={() => setActiveLayer('restoration')}
                className={`px-3 py-1 rounded-full transition ${
                  activeLayer === 'restoration' ? 'bg-sky-600 text-white font-medium shadow-sm' : 'hover:text-white'
                }`}
              >
                Crowns & FDI (Cyan)
              </button>
              <button
                type="button"
                onClick={() => setActiveLayer('raw')}
                className={`px-3 py-1 rounded-full transition ${
                  activeLayer === 'raw' ? 'bg-slate-700 text-white font-medium shadow-sm' : 'hover:text-white'
                }`}
              >
                Raw X-Ray
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-1.5 bg-black/70 backdrop-blur-md border border-slate-800 rounded-full px-3 py-1 text-[10px] font-mono text-cyan-300">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-ping" />
              <span>PERLNEST AI Real-time Detection</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

