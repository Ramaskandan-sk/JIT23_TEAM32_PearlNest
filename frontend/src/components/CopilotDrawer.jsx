import React, { useState, useEffect, useRef } from 'react'
import {
  Sparkles,
  X,
  Send,
  Stethoscope,
  Smile,
  Copy,
  Check,
  ShieldCheck
} from 'lucide-react'
import { apiFetch, safeParseJson } from '../utils/apiClient'

export default function CopilotDrawer({
  isOpen,
  onClose,
  role = 'patient',
  scan = null,
  onApplySoapNote = null
}) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [copiedIdx, setCopiedIdx] = useState(null)
  const bottomRef = useRef(null)
  const activeScanKeyRef = useRef(null)
  const copyTimerRef = useRef(null)

  const defaultPrompts =
    role === 'doctor'
      ? [
          'Generate SOAP chart note for current scan',
          'Draft insurance pre-authorization letter',
          'List recommended ADA CDT billing codes'
        ]
      : [
          'What does my X-ray result mean?',
          'How does a filling work? Will it hurt?',
          'Tips to prevent decay between teeth'
        ]

  // Seed or refresh assistant thread whenever active scan context changes
  useEffect(() => {
    if (!isOpen) return
    const scanKey = `${role}:${scan?.id || scan?.saved_scan_id || 'none'}`
    if (activeScanKeyRef.current === scanKey && messages.length > 0) return

    activeScanKeyRef.current = scanKey
    const teeth = scan?.summary?.teeth_detected ?? 0
    const caries = scan?.summary?.caries_assignments ?? 0
    setMessages([
      {
        sender: 'assistant',
        text:
          role === 'doctor'
            ? `Clinical Copilot ready. Loaded context: **${teeth} teeth** mapped, **${caries} caries lesion(s)** flagged. Ask for a SOAP note, insurance pre-authorization narrative, or ADA CDT billing codes.`
            : `Hello! I'm the **PERLNEST Patient Assistant**. Loaded scan summary: **${teeth} teeth** tracked and **${caries} area(s)** flagged for review. Ask me anything about your dental X-ray!`,
        prompts: defaultPrompts,
        cdtCodes: []
      }
    ])
  }, [isOpen, role, scan])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  if (!isOpen) return null

  const sendQuery = async (queryText) => {
    const clean = (queryText || input).trim()
    if (!clean || sending) return

    setInput('')
    setMessages((prev) => [...prev, { sender: 'user', text: clean }])
    setSending(true)

    try {
      const res = await apiFetch('/api/copilot/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: clean,
          context: {
            summary: scan?.summary || {},
            rows: scan?.rows || [],
            doctor_notes: scan?.doctor_notes || scan?.notes || ''
          }
        })
      })
      const data = await safeParseJson(res)
      if (!res.ok) {
        throw new Error(data.error || 'Copilot request failed')
      }

      setMessages((prev) => [
        ...prev,
        {
          sender: 'assistant',
          text: data.reply,
          prompts: data.suggested_prompts || [],
          cdtCodes: data.cdt_codes || [],
          disclaimer: data.disclaimer
        }
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'error',
          text: err.message || 'Unable to reach clinical copilot.'
        }
      ])
    } finally {
      setSending(false)
    }
  }

  const handleCopy = (text, idx) => {
    navigator.clipboard?.writeText(text)
    setCopiedIdx(idx)
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => setCopiedIdx(null), 2000)
  }

  return (
    <div
      className="fixed inset-0 z-[75] flex justify-end bg-slate-950/50 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="PERLNEST Clinical Copilot"
    >
      <div
        className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-6 py-4 border-b border-slate-200 bg-gradient-to-r from-sky-50 via-white to-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-2xl bg-[#1EB3E8]/15 border border-[#1EB3E8]/30 text-[#102B38] flex items-center justify-center">
              <Sparkles size={18} className="text-[#1EB3E8]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">PERLNEST AI Copilot</h3>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                  role === 'doctor'
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}>
                  {role === 'doctor' ? <Stethoscope size={10} /> : <Smile size={10} />}
                  <span>{role === 'doctor' ? 'Doctor Mode' : 'Patient Guide'}</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {scan ? `Context: Scan #${String(scan.id || 'preview').slice(0, 8)}` : 'General Dental Assistant'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
            aria-label="Close Copilot"
          >
            <X size={18} />
          </button>
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50 scrollbar-light">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${
                msg.sender === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[92%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-xs ${
                  msg.sender === 'user'
                    ? 'bg-slate-900 text-white rounded-br-sm'
                    : msg.sender === 'error'
                    ? 'bg-rose-50 border border-rose-200 text-rose-700'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                }`}
              >
                <div className="whitespace-pre-wrap font-sans">{msg.text}</div>

                {msg.cdtCodes && msg.cdtCodes.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                    {msg.cdtCodes.map((code) => (
                      <span
                        key={code}
                        className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 text-sky-700 font-mono text-[10px] font-bold"
                      >
                        CDT {code}
                      </span>
                    ))}
                  </div>
                )}

                {msg.sender === 'assistant' && idx > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.text, idx)}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-slate-800"
                    >
                      {copiedIdx === idx ? <Check size={11} className="text-emerald-600" /> : <Copy size={11} />}
                      <span>{copiedIdx === idx ? 'Copied' : 'Copy Response'}</span>
                    </button>
                    {role === 'doctor' && onApplySoapNote && (
                      <button
                        type="button"
                        onClick={() => onApplySoapNote(msg.text)}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-600 hover:text-sky-700"
                      >
                        <span>Insert into Clinical Notes</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {msg.prompts && msg.prompts.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {msg.prompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendQuery(prompt)}
                      className="rounded-full border border-sky-200 bg-white px-3 py-1 text-[11px] font-medium text-sky-700 hover:bg-sky-50 transition shadow-2xs"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-slate-500 pl-2">
              <span className="h-3.5 w-3.5 rounded-full border-2 border-sky-500 border-t-transparent animate-spin" />
              <span>Synthesizing clinical guidance...</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Footer */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendQuery()
          }}
          className="shrink-0 p-4 border-t border-slate-200 bg-white space-y-2"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                role === 'doctor'
                  ? 'Ask for SOAP note, CDT billing, or pre-auth...'
                  : 'Ask what your dental scan findings mean...'
              }
              className="flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="rounded-full bg-[#1EB3E8] p-2.5 text-white hover:bg-[#189ECE] transition disabled:opacity-40 shadow-sm"
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
            <ShieldCheck size={11} className="text-emerald-500" />
            <span>AI decision support — verify all findings with licensed clinician.</span>
          </div>
        </form>
      </div>
    </div>
  )
}
