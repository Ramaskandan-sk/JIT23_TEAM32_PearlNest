import React, { useState, useEffect } from 'react'
import { User, Lock, X, CheckCircle2, AlertCircle, Save } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { apiFetch, safeParseJson } from '../utils/apiClient'

export default function ProfileSettingsModal({ isOpen, onClose }) {
  const { user, updateUser } = useAuth()
  const [tab, setTab] = useState('profile') // 'profile' | 'password'
  const [profileForm, setProfileForm] = useState({
    full_name: '',
    phone: '',
    dob: '',
    license: '',
    specialty: ''
  })
  const [pwdForm, setPwdForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  })
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState(null) // { type: 'success' | 'error', text: string }

  useEffect(() => {
    if (isOpen && user) {
      setProfileForm({
        full_name: user.full_name || '',
        phone: user.phone || '',
        dob: user.extra_info?.dob || '',
        license: user.extra_info?.license || '',
        specialty: user.extra_info?.specialty || ''
      })
      setPwdForm({ current_password: '', new_password: '', confirm_password: '' })
      setFeedback(null)
    }
  }, [isOpen, user])

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose()
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen, onClose, saving])

  if (!isOpen || !user) return null

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFeedback(null)
    try {
      const extra_info = user.role === 'doctor'
        ? { license: profileForm.license, specialty: profileForm.specialty }
        : { dob: profileForm.dob }

      const res = await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: profileForm.full_name,
          phone: profileForm.phone,
          extra_info
        })
      })
      const data = await safeParseJson(res)
      if (!res.ok) throw new Error(data.error || 'Could not update profile.')
      if (data.user) updateUser(data.user)
      setFeedback({ type: 'success', text: 'Profile updated successfully.' })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Profile update failed.' })
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setFeedback(null)
    if (pwdForm.new_password.length < 6) {
      setFeedback({ type: 'error', text: 'New password must be at least 6 characters.' })
      return
    }
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      setFeedback({ type: 'error', text: 'New password and confirmation do not match.' })
      return
    }
    setSaving(true)
    try {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: pwdForm.current_password,
          new_password: pwdForm.new_password
        })
      })
      const data = await safeParseJson(res)
      if (!res.ok) throw new Error(data.error || 'Could not change password.')
      setPwdForm({ current_password: '', new_password: '', confirm_password: '' })
      setFeedback({ type: 'success', text: 'Password updated successfully.' })
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Password update failed.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={() => !saving && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="Account & Security Settings"
    >
      <div
        className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 sm:p-7 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-sky-600">Account Settings</span>
            <h3 className="text-lg font-bold text-slate-900">{user.full_name}</h3>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-full text-xs font-semibold">
          <button
            type="button"
            onClick={() => { setTab('profile'); setFeedback(null) }}
            className={`py-1.5 rounded-full flex items-center justify-center gap-1.5 transition ${
              tab === 'profile' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <User size={13} />
            <span>Profile Details</span>
          </button>
          <button
            type="button"
            onClick={() => { setTab('password'); setFeedback(null) }}
            className={`py-1.5 rounded-full flex items-center justify-center gap-1.5 transition ${
              tab === 'password' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Lock size={13} />
            <span>Security & Password</span>
          </button>
        </div>

        {feedback && (
          <div className={`rounded-xl border p-3 text-xs flex items-center gap-2 ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}>
            {feedback.type === 'error' ? <AlertCircle size={14} className="shrink-0" /> : <CheckCircle2 size={14} className="shrink-0" />}
            <span>{feedback.text}</span>
          </div>
        )}

        {tab === 'profile' ? (
          <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={profileForm.full_name}
                onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                type="tel"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                placeholder="+1 (555) 000-0000"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
            {user.role === 'doctor' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">License #</label>
                  <input
                    type="text"
                    value={profileForm.license}
                    onChange={(e) => setProfileForm({ ...profileForm, license: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Specialty</label>
                  <input
                    type="text"
                    value={profileForm.specialty}
                    onChange={(e) => setProfileForm({ ...profileForm, specialty: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={profileForm.dob}
                  onChange={(e) => setProfileForm({ ...profileForm, dob: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
                />
              </div>
            )}
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-5 py-2 font-semibold text-white hover:bg-slate-800 transition disabled:opacity-50"
              >
                <Save size={13} />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Current Password *</label>
              <input
                type="password"
                required
                value={pwdForm.current_password}
                onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">New Password * (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={pwdForm.new_password}
                onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Confirm New Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={pwdForm.confirm_password}
                onChange={(e) => setPwdForm({ ...pwdForm, confirm_password: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1EB3E8] px-5 py-2 font-semibold text-white hover:bg-[#189ECE] transition disabled:opacity-50"
              >
                <Lock size={13} />
                <span>{saving ? 'Updating...' : 'Update Password'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
