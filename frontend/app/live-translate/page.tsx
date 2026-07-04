'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { motion } from 'framer-motion'
import {
  LogOut, User, LayoutGrid, Radio, Mic, Square, AlertCircle, Volume2, VolumeX, Trash2,
} from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { liveTranslateApi } from '@/lib/api'
import { clearAuth } from '@/lib/auth'
import { useTranslation, Lang } from '@/lib/i18n'
import ToolNav from '@/components/layout/ToolNav'

const DotField = dynamic<Record<string, unknown>>(() => import('@/components/DotField.jsx'), { ssr: false })

interface Line { id: number; original: string; translated: string; lang: string }

const TARGET_LANGS = [
  { value: 'ar', label: 'العربية' },
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'Français' },
]
const TTS_LANG: Record<string, string> = { ar: 'ar-SA', en: 'en-US', fr: 'fr-FR' }
const CHUNK_MS = 4000

function NavPill({ label, icon, active, onClick }: { label: string; icon: React.ReactNode; active?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2 px-5 py-2 rounded-full border text-sm font-light tracking-wide transition-all"
      style={{ borderColor: active ? 'rgba(var(--accent-rgb),0.55)' : 'rgba(var(--fg-rgb),0.10)', background: active ? 'rgba(var(--accent-rgb),0.10)' : 'rgba(0,0,0,0.25)', color: active ? '#fff' : 'rgba(var(--fg-rgb),0.55)' }}>
      {icon}{label}
    </button>
  )
}

export default function LiveTranslatePage() {
  const router = useRouter()
  const { t, lang, setLang } = useTranslation()

  const [recording, setRecording] = useState(false)
  const [target,    setTarget]    = useState('ar')
  const [speak,     setSpeak]     = useState(false)
  const [lines,     setLines]     = useState<Line[]>([])
  const [error,     setError]     = useState('')
  const [pending,   setPending]   = useState(0)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef   = useRef<MediaStream | null>(null)
  const targetRef   = useRef(target)
  const speakRef    = useRef(speak)
  const idRef       = useRef(0)
  const scrollRef   = useRef<HTMLDivElement | null>(null)

  useEffect(() => { targetRef.current = target }, [target])
  useEffect(() => { speakRef.current = speak }, [speak])
  useEffect(() => () => { stop() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }) }, [lines])

  const sendChunk = useCallback(async (blob: Blob) => {
    if (blob.size < 2000) return // skip near-silent/empty chunks
    const fd = new FormData()
    fd.append('audio', blob, 'chunk.webm')
    fd.append('target_language', targetRef.current)
    fd.append('source_language', 'auto')
    setPending(p => p + 1)
    try {
      const { data } = await liveTranslateApi.chunk(fd)
      if (data.original || data.translated) {
        setLines(prev => [...prev, { id: ++idRef.current, original: data.original, translated: data.translated, lang: data.language_detected }])
        if (speakRef.current && data.translated && 'speechSynthesis' in window) {
          const u = new SpeechSynthesisUtterance(data.translated)
          u.lang = TTS_LANG[targetRef.current] || 'en-US'
          window.speechSynthesis.speak(u)
        }
      }
    } catch (err: unknown) {
      const d = (err as { response?: { data?: { detail?: string } } })?.response?.data
      if (d?.detail) setError(d.detail)
    } finally {
      setPending(p => Math.max(0, p - 1))
    }
  }, [])

  async function startCycle(stream: MediaStream) {
    // Each chunk is its own short recording so the backend gets a self-contained file.
    if (!streamRef.current) return
    const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : ''
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
    recorderRef.current = rec
    const parts: Blob[] = []
    rec.ondataavailable = (e) => { if (e.data.size > 0) parts.push(e.data) }
    rec.onstop = () => {
      const blob = new Blob(parts, { type: mime || 'audio/webm' })
      sendChunk(blob)
      if (streamRef.current) startCycle(streamRef.current) // loop to next chunk
    }
    rec.start()
    setTimeout(() => { if (rec.state !== 'inactive') rec.stop() }, CHUNK_MS)
  }

  async function start() {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      setRecording(true)
      startCycle(stream)
    } catch {
      setError(t('live_mic_error'))
    }
  }

  function stop() {
    setRecording(false)
    try { recorderRef.current?.state !== 'inactive' && recorderRef.current?.stop() } catch {}
    recorderRef.current = null
    streamRef.current?.getTracks().forEach(tr => tr.stop())
    streamRef.current = null
  }

  function toggle() { recording ? stop() : start() }
  function clearLines() { setLines([]) }
  function logout() { stop(); clearAuth(); router.push('/login') }

  return (
    <div className="relative min-h-screen overflow-x-hidden rail-offset" style={{ background: 'linear-gradient(180deg, var(--bg-0) 0%, var(--bg-1) 60%, var(--bg-0) 100%)' }}>
      <div className="pointer-events-none absolute inset-0 z-0" style={{ opacity: 0.5 }}>
        <DotField dotRadius={2} dotSpacing={24} gradientFrom="rgba(var(--accent-rgb),0.1)" gradientTo="rgba(0,80,200,0.5)" bulgeOnly bulgeStrength={90} cursorRadius={260} glowColor="rgba(var(--accent-rgb),0.1)" glowRadius={120} waveAmplitude={2} />
      </div>

      <ToolNav />

      <main className="relative z-10 mx-auto w-full max-w-4xl px-6 pb-24">
        <div className="text-center mb-8 mt-4">
          <div className="inline-flex items-center justify-center mb-4 h-14 w-14 rounded-2xl" style={{ background: 'rgba(var(--accent-rgb),0.10)', border: '1px solid rgba(var(--accent-rgb),0.30)' }}>
            <Radio className="h-7 w-7" style={{ color: 'var(--accent)' }} />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">{t('live_title')}</h1>
          <p className="mt-2 text-sm" style={{ color: 'rgba(var(--fg-rgb),0.5)' }}>{t('live_subtitle')}</p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-4 mb-8">
          {/* Record button */}
          <button onClick={toggle} className="relative flex items-center gap-2.5 rounded-full px-7 py-3.5 font-semibold transition-all"
            style={{ background: recording ? 'rgba(255,60,60,0.15)' : 'linear-gradient(90deg, var(--accent-hover), var(--accent))', border: recording ? '1px solid rgba(255,60,60,0.5)' : 'none', color: recording ? '#ff8a8a' : 'var(--primary-foreground)', boxShadow: recording ? 'none' : '0 0 24px rgba(var(--accent-rgb),0.25)' }}>
            {recording ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-4 w-4" />}
            {recording ? t('live_stop') : t('live_start')}
            {recording && <motion.span className="absolute -right-1 -top-1 h-3 w-3 rounded-full" style={{ background: '#ff4d4d' }} animate={{ opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} />}
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs" style={{ color: 'rgba(var(--fg-rgb),0.45)' }}>{t('live_target')}</span>
            <select value={target} onChange={(e) => setTarget(e.target.value)} disabled={recording}
              style={{ background: 'var(--bg-3)', border: '1px solid rgba(var(--fg-rgb),0.12)', color: 'var(--text-primary)', borderRadius: 10, padding: '8px 12px', fontSize: 14, outline: 'none', opacity: recording ? 0.5 : 1 }}>
              {TARGET_LANGS.map(o => <option key={o.value} value={o.value} style={{ background: 'var(--bg-2)' }}>{o.label}</option>)}
            </select>
          </div>

          <button onClick={() => setSpeak(s => !s)} className="flex items-center gap-2 rounded-full px-4 py-2.5 text-sm transition-all"
            style={{ border: '1px solid rgba(var(--fg-rgb),0.12)', background: speak ? 'rgba(var(--accent-rgb),0.12)' : 'rgba(0,0,0,0.25)', color: speak ? '#fff' : 'rgba(var(--fg-rgb),0.5)' }}>
            {speak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} {t('live_speak')}
          </button>

          {lines.length > 0 && (
            <button onClick={clearLines} className="p-2.5 rounded-full transition-colors hover:bg-[rgba(var(--fg-rgb),0.10)]" style={{ color: 'rgba(var(--fg-rgb),0.4)', border: '1px solid rgba(var(--fg-rgb),0.10)' }}>
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        {recording && (
          <div className="flex items-center justify-center gap-2 mb-4 text-sm" style={{ color: '#7ad0ff' }}>
            <span className="flex gap-1">
              {[0, 1, 2].map(i => <motion.span key={i} className="h-2 w-2 rounded-full" style={{ background: 'var(--accent)' }} animate={{ scaleY: [1, 2, 1] }} transition={{ repeat: Infinity, duration: 0.9, delay: i * 0.15 }} />)}
            </span>
            {t('live_listening')} {pending > 0 && <span style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>({pending})</span>}
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 mb-5 text-sm rounded-xl px-4 py-3" style={{ background: 'rgba(255,60,60,0.08)', border: '1px solid rgba(255,60,60,0.25)', color: '#ff8a8a' }}>
            <AlertCircle className="h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        {/* Transcript */}
        <div ref={scrollRef} className="rounded-2xl overflow-y-auto" style={{ border: '1px solid rgba(var(--fg-rgb),0.10)', background: 'var(--bg-2)', maxHeight: '52vh', minHeight: 240 }}>
          {lines.length === 0 ? (
            <p className="text-sm text-center py-20 px-6" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>{t('live_empty')}</p>
          ) : (
            lines.map((line, i) => (
              <motion.div key={line.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className="grid md:grid-cols-2 gap-4 px-5 py-4" style={{ borderTop: i ? '1px solid rgba(var(--fg-rgb),0.06)' : 'none' }}>
                <div>
                  <p className="text-[10px] uppercase tracking-wide mb-1" style={{ color: 'rgba(var(--fg-rgb),0.3)' }}>{t('live_original')} {line.lang && `· ${line.lang}`}</p>
                  <p className="text-sm" style={{ color: 'rgba(var(--fg-rgb),0.55)' }}>{line.original}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wide mb-1" style={{ color: 'rgba(var(--accent-rgb),0.6)' }}>{t('live_translated')}</p>
                  <p className="text-sm text-[var(--text-primary)]">{line.translated}</p>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </main>
    </div>
  )
}
