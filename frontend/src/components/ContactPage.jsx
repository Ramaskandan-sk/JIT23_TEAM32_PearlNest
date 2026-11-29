import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Mail,
  Phone,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  MapPin,
  ShieldCheck,
  AlertCircle
} from 'lucide-react'
import { safeParseJson } from '../utils/apiClient'

export default function ContactPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    organization: '',
    phone: '',
    role: 'Dentist / Private Practice',
    message: ''
  })
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [inquiryId, setInquiryId] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setSubmitError('')
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      })
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit inquiry.')
      }
      setInquiryId(data.inquiry_id || '')
      setSubmitted(true)
    } catch (err) {
      setSubmitError(err.message || 'Unable to send your message right now. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-16 py-10 px-6 sm:px-10 lg:px-12 max-w-7xl mx-auto">
      {/* Hero Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-3.5 py-1 text-xs font-semibold text-sky-700">
          <Sparkles size={13} className="text-sky-500" />
          <span>Connect with PERLNEST Dental AI</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-slate-900">
          Contact Clinical Solutions
        </h1>
        <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
          Discover how PERLNEST's multi-model chairside computer vision elevates diagnostic consistency and patient trust.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-12">
        {/* Left Form (7 Cols) */}
        <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-8 sm:p-12 shadow-sm">
          {submitted ? (
            <div className="py-12 text-center space-y-4">
              <div className="h-16 w-16 rounded-full bg-emerald-50 text-emerald-500 border border-emerald-200 flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="text-2xl font-bold text-slate-900">Thank You, {form.name}!</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                Your inquiry {inquiryId ? `(#${inquiryId})` : ''} has been logged. Our clinical solutions specialist will reach out to <span className="font-semibold text-slate-800">{form.email}</span> within 24 hours.
              </p>
              <div className="pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitted(false)
                    setForm({ name: '', email: '', organization: '', phone: '', role: 'Dentist / Private Practice', message: '' })
                  }}
                  className="rounded-full bg-slate-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
                >
                  Send Another Inquiry
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 text-xs">
              <h3 className="text-xl font-bold text-slate-900 mb-2">Practice & Contact Details</h3>

              {submitError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 flex items-center gap-2">
                  <AlertCircle size={15} className="shrink-0 text-rose-500" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1.5">Your Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="Dr. Jordan Hayes, DDS"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1.5">Work Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="jordan.hayes@dentalgroup.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1.5">Organization / Practice Name</label>
                  <input
                    type="text"
                    placeholder="Horizon Dental Partners"
                    value={form.organization}
                    onChange={(e) => setForm({ ...form, organization: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1.5">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="+1 (555) 234-5678"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1.5">Primary Practice Type</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                >
                  <option value="Dentist / Private Practice">Dentist / Solo Private Practice</option>
                  <option value="Multi-Location DSO">Dental Service Organization (DSO / Multi-location)</option>
                  <option value="University Dental School">University / Academic Dental School</option>
                  <option value="Dental Laboratory / Radiologist">Dental Laboratory / Radiologist</option>
                  <option value="Patient / Inquirer">Patient / General Inquirer</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1.5">How Can We Help?</label>
                <textarea
                  rows={4}
                  placeholder="Tell us about your operatory setup, PMS software, or research goals..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-sky-500 py-3.5 text-xs font-semibold text-white shadow-md shadow-sky-500/20 hover:bg-sky-400 transition active:scale-95 disabled:opacity-50"
                >
                  {submitting ? 'Submitting Inquiry...' : 'Submit Message'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Right Info Cards (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-8 space-y-6 shadow-sm">
            <h3 className="text-xl font-bold text-slate-900">Direct Inquiries</h3>

            <div className="space-y-4 text-xs text-slate-600">
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 border border-sky-100">
                  <Mail size={16} />
                </div>
                <div>
                  <div className="font-semibold text-slate-900">Clinical Solutions Email</div>
                  <a href="mailto:solutions@perlnest.ai" className="text-sky-600 hover:underline">solutions@perlnest.ai</a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                  <Phone size={16} />
                </div>
                <div>
                  <div className="font-semibold text-slate-900">Telephone Support</div>
                  <a href="tel:+18884673275" className="text-sky-600 hover:underline font-medium">+1 (888) 467-3275</a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-100">
                  <MapPin size={16} />
                </div>
                <div>
                  <div className="font-semibold text-slate-900">Clinical Operations</div>
                  <div>8455 Beverly Blvd, Suite 400<br />Los Angeles, CA 90048</div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Portal Access */}
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-8 space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-xs uppercase tracking-wider">
              <ShieldCheck size={15} className="text-emerald-600" />
              <span>Interactive Clinical Sandbox</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Launch our interactive clinical demonstration directly inside the Portal login screen with one-click Doctor or Patient sandbox access.
            </p>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition"
            >
              <span>Open Clinical Login Portal</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
