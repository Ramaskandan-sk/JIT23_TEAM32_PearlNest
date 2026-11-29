import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Gauge,
  Info,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Layers,
  Database
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function formatPercent(value) {
  return `${Number(value).toFixed(1)}%`
}

export default function BenchmarksPage() {
  const [models, setModels] = useState([])
  const [isUsingFallback, setIsUsingFallback] = useState(false)

  const officialBenchmarks = [
    {
      id: 'tooth',
      name: 'Tooth Detection & FDI',
      architecture: 'YOLOv8n Object Detection • 32 FDI Classes',
      test_images: 28,
      instances: 690,
      metrics: {
        Precision: 95.4,
        Recall: 95.0,
        'mAP@50': 97.9,
        'mAP@50-95': 67.2,
      },
      note: 'Held-out test set contains 28 panoramic radiographs.',
    },
    {
      id: 'caries',
      name: 'Caries Segmentation',
      architecture: 'YOLOv8n-Seg Instance Segmentation • 1 Class',
      test_images: 53,
      instances: 53,
      metrics: {
        'Mask Precision': 98.1,
        'Mask Recall': 99.4,
        'Mask mAP@50': 99.3,
        'Mask mAP@50-95': 70.5,
      },
      note: 'Held-out test set contains 53 images and 53 instances.',
    },
    {
      id: 'findings',
      name: 'Dental Findings Segmentation',
      architecture: 'YOLOv8n-Seg Instance Segmentation • 5 Classes',
      test_images: 130,
      instances: 3651,
      metrics: {
        'Mask Precision': 73.3,
        'Mask Recall': 73.6,
        'Mask mAP@50': 75.2,
        'Mask mAP@50-95': 53.2,
      },
      note: 'Random image-level split (seed 42); patient-level separation not established.',
    },
  ]

  useEffect(() => {
    fetch('/api/performance')
      .then((res) => {
        if (!res.ok) throw new Error('API performance endpoint returned non-200 status.')
        return res.json()
      })
      .then((data) => {
        if (data.models && Array.isArray(data.models) && data.models.length > 0) {
          setModels(data.models)
          setIsUsingFallback(false)
        } else {
          setModels(officialBenchmarks)
          setIsUsingFallback(true)
        }
      })
      .catch(() => {
        setModels(officialBenchmarks)
        setIsUsingFallback(true)
      })
  }, [])

  const displayModels = models.length > 0 ? models : officialBenchmarks

  const chartData = displayModels.map((m) => ({
    name: m.id === 'tooth' ? 'Tooth Detection' : m.id === 'caries' ? 'Caries Seg' : 'Findings Seg',
    Precision: m.metrics.Precision ?? m.metrics['Mask Precision'] ?? 0,
    Recall: m.metrics.Recall ?? m.metrics['Mask Recall'] ?? 0,
    'mAP@50': m.metrics['mAP@50'] ?? m.metrics['Mask mAP@50'] ?? 0,
  }))

  return (
    <div className="py-8 px-6 sm:px-10 lg:px-12 max-w-7xl mx-auto space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-3 py-0.5 text-xs font-semibold text-sky-700 mb-2">
            <TrendingUp size={13} className="text-sky-500" />
            <span>Clinical Precision & Verification</span>
          </div>
          <h1 className="text-3xl font-extrabold uppercase tracking-tight text-slate-900">
            Model Benchmarks & Performance
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600">
            Recorded evaluation metrics obtained from independent held-out test splits for the three designated YOLO neural networks.
          </p>
        </div>

        <Link
          to="/studio"
          className="inline-flex items-center gap-2 rounded-full bg-[#1EB3E8] px-6 py-2.5 text-xs font-semibold text-white shadow-md shadow-sky-500/20 hover:bg-[#189ECE] transition"
        >
          <span>Test in AI Studio</span>
          <ArrowRight size={14} />
        </Link>
      </div>

      {isUsingFallback && (
        <div className="rounded-2xl border border-sky-100 bg-sky-50/70 p-4 text-xs text-slate-700 flex items-center gap-2.5 shadow-sm">
          <Info size={16} className="text-sky-600 shrink-0" />
          <span>Displaying verified held-out evaluation benchmarks from clinical project handoff records.</span>
        </div>
      )}

      {/* Model Bento Cards */}
      <div className="grid gap-6 md:grid-cols-3">
        {displayModels.map((m, idx) => (
          <div
            key={m.id}
            className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm flex flex-col justify-between hover:shadow-md transition"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="rounded-full bg-sky-50 border border-sky-200 px-3 py-0.5 text-[11px] font-mono font-bold text-sky-700 uppercase">
                  {m.id === 'tooth' ? 'Model 01' : m.id === 'caries' ? 'Model 02' : 'Model 03'}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-mono text-slate-600 border border-slate-200">
                  {m.test_images} Test Images
                </span>
              </div>

              <h3 className="text-base font-bold text-slate-900">{m.name}</h3>
              <p className="text-[11px] text-slate-500 mt-1">{m.architecture}</p>

              {/* Metric rows */}
              <div className="mt-6 space-y-3">
                {Object.entries(m.metrics).map(([label, val]) => (
                  <div key={label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600 text-[11px] font-medium">{label}</span>
                      <span className="font-mono text-slate-900 font-bold text-xs">
                        {formatPercent(val)}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-sky-400 to-[#1EB3E8] rounded-full"
                        style={{ width: `${Math.min(100, Math.max(0, val))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-3 text-[10px] leading-4 text-slate-400">
              {m.instances.toLocaleString()} test instances • {m.note}
            </div>
          </div>
        ))}
      </div>

      {/* Comparative Chart */}
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm space-y-6">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Cross-Model Comparison</h3>
          <p className="text-xs text-slate-500">
            Independent held-out test splits comparing Precision, Recall, and mAP@50 across models.
          </p>
        </div>

        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="#F1F5F9" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} stroke="#64748B" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '12px',
                  fontSize: '11px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
                  color: '#0F172A',
                }}
                formatter={(val) => `${Number(val).toFixed(1)}%`}
              />
              <Bar dataKey="Precision" fill="#0284C7" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Recall" fill="#4F46E5" radius={[4, 4, 0, 0]} />
              <Bar dataKey="mAP@50" fill="#94A3B8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap gap-6 border-t border-slate-100 pt-4 text-xs text-slate-600">
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-[#0284C7]" /> Precision
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-[#4F46E5]" /> Recall
          </span>
          <span className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-[#94A3B8]" /> mAP@50
          </span>
        </div>
      </div>

      {/* Limitations Notes */}
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
          Evaluation Scope & Context
        </h3>
        <ul className="list-disc pl-5 space-y-2 text-xs text-slate-600 leading-relaxed">
          <li>
            These metrics reflect separate held-out test splits for the three individual models. They do not represent joint clinical validation of the combined end-to-end pipeline.
          </li>
          <li>
            Model 1 test set comprises 28 X-rays; Model 2 test set comprises 53 images.
          </li>
          <li>
            Model 3 split was performed randomly at the image level (seed 42); patient-level separation was not verified in the source dataset.
          </li>
          <li>
            Metrics must not be described as general clinical accuracy or diagnostic certainty.
          </li>
        </ul>
      </div>

      {/* Research Disclaimer */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-600 flex items-start gap-3">
        <ShieldCheck size={18} className="text-slate-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-slate-900 font-semibold">Educational & Research Disclaimer: </strong>
          Pearl is an experimental deep learning system. Model predictions and tooth-wise assignments are intended strictly for computational study and do not constitute clinical diagnosis or a substitute for professional dental evaluation.
        </div>
      </div>
    </div>
  )
}

