'use client'

import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LogOut, User, LayoutGrid, Globe2, Loader2,
  AlertCircle, Copy, Download, Play, Pause, Clock, X, Trash2,
} from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { transcriptionApi, mediaApi, translationApi } from '@/lib/api'
import { clearAuth } from '@/lib/auth'
import { useTranslation, Lang } from '@/lib/i18n'
import ToolNav from '@/components/layout/ToolNav'

const BeamFallback = () => (
  <div style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'center', overflow: 'hidden' }}>
    <div style={{ position: 'absolute', top: 0, width: 2, height: '55%', background: 'linear-gradient(to bottom, rgba(var(--accent-rgb),0.85) 0%, rgba(var(--accent-rgb),0) 100%)', boxShadow: '0 0 12px 3px rgba(var(--accent-rgb),0.35), 0 0 40px 8px rgba(var(--accent-rgb),0.12)' }} />
    <div style={{ position: 'absolute', top: '10%', width: 600, height: 300, background: 'radial-gradient(ellipse, rgba(var(--accent-rgb),0.07) 0%, transparent 70%)' }} />
  </div>
)

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const LaserFlow = dynamic<any>(
  () => import('@/components/LaserFlow.jsx').then((m) => ({ default: m.LaserFlow })),
  { ssr: false, loading: BeamFallback }
)

const DotField = dynamic<Record<string, unknown>>(
  () => import('@/components/DotField.jsx'),
  { ssr: false }
)

type Step = 'upload' | 'processing' | 'review'

const TRANSLATE_LANGS = [
  { value: 'ar', label: 'العربية' },
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'Français' },
]


/* ── Bottom step pill ───────────────────────────────────────────────────── */
function StepPill({
  num, label, icon, active, current,
}: {
  num: number; label: string; icon: React.ReactNode; active: boolean; current: boolean
}) {
  return (
    <div className="relative flex items-center" aria-current={current ? 'step' : undefined}>
      <span
        className="absolute -left-3 -top-2 text-[11px] font-bold z-10"
        aria-hidden="true"
        style={{ color: active ? 'rgba(var(--accent-rgb),0.9)' : 'rgba(var(--fg-rgb),0.55)' }}
      >
        {num}
      </span>
      <div
        className="flex items-center gap-2 px-5 py-2.5 rounded-full border text-sm font-light tracking-wide transition-all"
        style={{
          borderColor: current ? 'rgba(var(--accent-rgb),0.6)' : active ? 'rgba(var(--fg-rgb),0.12)' : 'rgba(var(--fg-rgb),0.07)',
          background:  current ? 'rgba(0,40,80,0.85)'  : active ? 'rgba(0,20,40,0.7)'       : 'rgba(0,10,20,0.5)',
          color:       active  ? 'rgba(var(--fg-rgb),0.90)' : 'rgba(var(--fg-rgb),0.60)',
          boxShadow:   current ? '0 0 20px rgba(var(--accent-rgb),0.15)' : 'none',
        }}
      >
        {icon}
        {label}
      </div>
    </div>
  )
}

function DottedConnector({ active }: { active: boolean }) {
  return (
    <div className="flex items-center gap-0.5 mx-2">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="rounded-full"
          style={{
            width: 3, height: 3,
            background: active ? 'rgba(var(--accent-rgb),0.4)' : 'rgba(var(--fg-rgb),0.12)',
          }}
        />
      ))}
      <div style={{ color: active ? 'rgba(var(--accent-rgb),0.5)' : 'rgba(var(--fg-rgb),0.15)', fontSize: 10 }}>›</div>
    </div>
  )
}

/* ── Skip icon (replicate the ↺10 look) ─────────────────────────────────── */
function Skip10({ direction, onClick }: { direction: 'back' | 'fwd'; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={direction === 'back' ? 'Skip back 10 seconds' : 'Skip forward 10 seconds'}
      className="flex flex-col items-center icon-btn"
      style={{ color: 'var(--text-secondary)' }}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        {direction === 'back' ? (
          <>
            <path d="M12 5V3l-4 3 4 3V7a6 6 0 1 1-6 6" />
            <text x="8" y="20" fontSize="6" fill="currentColor" stroke="none" fontFamily="sans-serif">10</text>
          </>
        ) : (
          <>
            <path d="M12 5V3l4 3-4 3V7a6 6 0 1 0 6 6" />
            <text x="8" y="20" fontSize="6" fill="currentColor" stroke="none" fontFamily="sans-serif">10</text>
          </>
        )}
      </svg>
    </button>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════ */

interface Segment { start: number; end: number; text: string }

interface HistoryItem {
  id: string
  title: string
  resultText: string
  segments: Segment[]
  audioUrl: string
  langDetected: string
  createdAt: string
}

const HISTORY_KEY = 'mpp_transcription_history'
const HISTORY_MAX = 10

export default function TranscriptionPage() {
  const router = useRouter()
  const { t, lang, setLang } = useTranslation()

  const LANG_OPTS = useMemo(() => [
    { value: 'auto', label: t('tr_lang_auto') },
    { value: 'ar',   label: t('tr_lang_ar')   },
    { value: 'en',   label: t('tr_lang_en')   },
    { value: 'fr',   label: t('tr_lang_fr')   },
  ], [lang]) // eslint-disable-line react-hooks/exhaustive-deps

  const [step,           setStep]           = useState<Step>('upload')
  const [fileName,       setFileName]       = useState('')
  const [language,       setLanguage]       = useState('auto')
  const [jobId,          setJobId]          = useState<number | null>(null)
  const [mediaAssetId,   setMediaAssetId]   = useState<number | null>(null)
  const [audioUrl,       setAudioUrl]       = useState<string>('')
  const [segments,       setSegments]       = useState<Segment[]>([])
  const [resultText,     setResultText]     = useState('')
  const [translatedText, setTranslatedText] = useState('')
  const [editLeft,       setEditLeft]       = useState('')
  const [editRight,      setEditRight]      = useState('')
  const [langDetected,   setLangDetected]   = useState('')
  const [uploadErr,      setUploadErr]      = useState('')
  const [progress,       setProgress]       = useState(0)
  const [dragOver,       setDragOver]       = useState(false)
  const [playing,        setPlaying]        = useState(false)
  const [currentTime,    setCurrentTime]    = useState(0)
  const [duration,       setDuration]       = useState(0)
  const [fontSize,       setFontSize]       = useState<'sm' | 'base'>('sm')
  const [translateOpen,  setTranslateOpen]  = useState(false)
  const [translating,    setTranslating]    = useState(false)
  const [history,        setHistory]        = useState<HistoryItem[]>([])
  const [historyOpen,    setHistoryOpen]    = useState(false)

  const pollRef      = useRef<ReturnType<typeof setInterval> | null>(null)
  const progressRef  = useRef<ReturnType<typeof setInterval> | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const audioRef     = useRef<HTMLAudioElement | null>(null)
  const activeSegRef = useRef<HTMLSpanElement | null>(null)

  const stopPolling = useCallback(() => {
    if (pollRef.current)    { clearInterval(pollRef.current);    pollRef.current    = null }
    if (progressRef.current){ clearInterval(progressRef.current); progressRef.current = null }
  }, [])

  useEffect(() => () => stopPolling(), [stopPolling])

  /* Close history panel on Escape */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && historyOpen) setHistoryOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [historyOpen])

  /* Load history from localStorage on mount */
  useEffect(() => {
    try {
      const stored = localStorage.getItem(HISTORY_KEY)
      if (stored) setHistory(JSON.parse(stored))
    } catch {}
  }, [])

  function addToHistory(item: Omit<HistoryItem, 'id' | 'createdAt'>) {
    const entry: HistoryItem = { ...item, id: Date.now().toString(), createdAt: new Date().toISOString() }
    setHistory(prev => {
      const updated = [entry, ...prev].slice(0, HISTORY_MAX)
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(updated)) } catch {}
      return updated
    })
  }

  function deleteFromHistory(id: string) {
    setHistory(prev => {
      const updated = prev.filter(h => h.id !== id)
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(updated)) } catch {}
      return updated
    })
  }

  function loadFromHistory(item: HistoryItem) {
    stopPolling(); setPlaying(false); audioRef.current?.pause()
    setResultText(item.resultText); setEditLeft(item.resultText)
    setSegments(item.segments); setLangDetected(item.langDetected)
    setAudioUrl(item.audioUrl); setTranslatedText(''); setEditRight('')
    setCurrentTime(0); setDuration(0); setFileName(item.title)
    setHistoryOpen(false); setStep('review')
  }

  /* Audio playback sync */
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !audioUrl) return
    audio.src = audioUrl
    const onTime  = () => setCurrentTime(audio.currentTime)
    const onMeta  = () => setDuration(audio.duration)
    const onEnded = () => setPlaying(false)
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('ended', onEnded)
    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('loadedmetadata', onMeta)
      audio.removeEventListener('ended', onEnded)
    }
  }, [audioUrl])

  /* Scroll active segment into view */
  useEffect(() => {
    activeSegRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [currentTime])

  function activeSegmentIdx(): number {
    if (!segments.length) return -1
    for (let i = segments.length - 1; i >= 0; i--) {
      if (currentTime >= segments[i].start) return i
    }
    return -1
  }

  function togglePlay() {
    const audio = audioRef.current
    if (!audio) return
    if (playing) { audio.pause(); setPlaying(false) }
    else         { audio.play().catch(() => {}); setPlaying(true) }
  }

  function seek(delta: number) {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = Math.max(0, Math.min(audio.currentTime + delta, audio.duration || 0))
  }

  function seekToSegment(idx: number) {
    const audio = audioRef.current
    if (!audio || !segments[idx]) return
    audio.currentTime = segments[idx].start
    audio.play().catch(() => {})
    setPlaying(true)
  }

  function fakeProgressTo(target: number) {
    if (progressRef.current) clearInterval(progressRef.current)
    progressRef.current = setInterval(() => {
      setProgress((p) => {
        if (p >= target) { clearInterval(progressRef.current!); return p }
        return Math.min(p + 2, target)
      })
    }, 200)
  }

  function applyResult(data: { result_text?: string; segments?: Segment[]; language_detected?: string; media_asset_detail?: { file?: string } }) {
    const segs = data.segments ?? []
    setResultText(data.result_text ?? '')
    setEditLeft(data.result_text ?? '')
    setSegments(segs)
    setLangDetected(data.language_detected ?? '')
    const fileUrl = data.media_asset_detail?.file ?? ''
    setAudioUrl(fileUrl)
    if (audioRef.current && fileUrl) audioRef.current.src = fileUrl
  }

  async function pollUntilDone(id: number) {
    fakeProgressTo(85)
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await transcriptionApi.get(id)
        if (data.status === 'completed') {
          stopPolling(); setProgress(100)
          applyResult(data)
          addToHistory({
            title: fileName,
            resultText: data.result_text ?? '',
            segments: data.segments ?? [],
            audioUrl: data.media_asset_detail?.file ?? '',
            langDetected: data.language_detected ?? '',
          })
          setTimeout(() => setStep('review'), 600)
        } else if (data.status === 'failed') {
          stopPolling()
          setUploadErr(data.error_message || 'Transcription failed.')
          setStep('upload')
        }
      } catch { /* network blip */ }
    }, 3000)
  }

  async function handleFiles(files: FileList | File[]) {
    const file = files instanceof FileList ? files[0] : files[0]
    if (!file) return
    setUploadErr(''); setFileName(file.name); setProgress(5); setStep('processing'); stopPolling()
    try {
      const fd = new FormData()
      fd.append('file', file); fd.append('title', file.name)
      fakeProgressTo(35)
      const mediaRes = await mediaApi.upload(fd)
      const assetId: number = mediaRes.data.id
      setMediaAssetId(assetId)
      setProgress(40); fakeProgressTo(55)
      const jobRes = await transcriptionApi.create({
        title: file.name, media_asset: assetId,
        language: language,
      })
      setJobId(jobRes.data.id); setProgress(55)
      await pollUntilDone(jobRes.data.id)
    } catch (err: unknown) {
      stopPolling()
      const d = (err as { response?: { data?: { detail?: string; non_field_errors?: string[] } } })?.response?.data
      setUploadErr(d?.detail ?? d?.non_field_errors?.[0] ?? 'Upload failed.')
      setStep('upload')
    }
  }

  async function handleRetranscribe(lang: string) {
    if (!mediaAssetId) return
    setTranslatedText(''); setEditRight(''); setResultText(''); setSegments([])
    setLangDetected(''); setProgress(5); setStep('processing'); stopPolling()
    try {
      fakeProgressTo(55)
      const jobRes = await transcriptionApi.create({
        title: fileName, media_asset: mediaAssetId,
        language: lang,
      })
      setJobId(jobRes.data.id); setProgress(55)
      await pollUntilDone(jobRes.data.id)
    } catch { setStep('review') }
  }

  async function handleTranslate(targetLang: string) {
    setTranslateOpen(false); setTranslating(true)
    const srcLang = language !== 'auto' ? language : ['en', 'fr', 'ar'].includes(langDetected) ? langDetected : 'en'
    const textToTranslate = editLeft || resultText
    try {
      const res = await translationApi.create({
        source_text: textToTranslate, source_language: srcLang, target_language: targetLang,
      })
      const translated = res.data?.translated_text ?? ''
      setTranslatedText(translated); setEditRight(translated)
    } catch {
      setTranslatedText(''); setEditRight('')
    } finally { setTranslating(false) }
  }

  function copyText()   { navigator.clipboard.writeText(editLeft || resultText).catch(() => {}) }
  function exportText() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([editLeft || resultText], { type: 'text/plain;charset=utf-8' }))
    a.download = `transcript-${fileName || 'output'}.txt`; a.click()
  }
  function reset() {
    stopPolling(); setPlaying(false); audioRef.current?.pause()
    setStep('upload'); setProgress(0); setFileName(''); setJobId(null)
    setMediaAssetId(null); setAudioUrl(''); setSegments([]); setResultText('')
    setEditLeft(''); setEditRight(''); setTranslatedText(''); setLangDetected('')
    setUploadErr(''); setTranslating(false); setLanguage('auto'); setCurrentTime(0)
  }
  function logout() { clearAuth(); router.push('/login') }

  const stepIndex  = (['upload', 'processing', 'review'] as Step[]).indexOf(step)
  const activeIdx  = activeSegmentIdx()
  const hasAudio   = Boolean(audioUrl)
  const hasSplitView = Boolean(translatedText || translating)

  /* Auto-highlight detected language tab */
  useEffect(() => {
    if (step === 'review') setLanguage(['ar', 'en', 'fr'].includes(langDetected) ? langDetected : 'auto')
  }, [step, langDetected])

  /* Format mm:ss */
  function fmt(s: number) {
    const m = Math.floor(s / 60); const sec = Math.floor(s % 60)
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  return (
    <div
      className="relative min-h-screen overflow-x-hidden rail-offset"
      style={{ background: 'linear-gradient(180deg, var(--bg-0) 0%, var(--bg-1) 60%, var(--bg-0) 100%)' }}
    >
      {/* DotField — full-screen subtle dot grid texture */}
      <div className="pointer-events-none absolute inset-0 z-0" style={{ opacity: 0.55 }}>
        <DotField
          dotRadius={2}
          dotSpacing={24}
          gradientFrom="rgba(var(--accent-rgb),0.1)"
          gradientTo="rgba(0,80,200,0.5)"
          bulgeOnly={true}
          bulgeStrength={90}
          cursorRadius={260}
          glowColor="rgba(var(--accent-rgb),0.1)"
          glowRadius={120}
          waveAmplitude={2}
        />
      </div>

      {/* LaserFlow — top beam, masked at ~65vh so fog doesn't bleed below upload zone */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 z-0"
        style={{
          height: '68vh',
          maskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)',
        }}
      >
        <LaserFlow
          color="var(--accent)"
          flowSpeed={1}
          verticalSizing={1}
          horizontalSizing={0.2}
          fogIntensity={0}
          fogScale={0}
          wispIntensity={2}
          wispDensity={2}
          decay={2}
          falloffStart={0.5}
          horizontalBeamOffset={-0.01}
          verticalBeamOffset={-0.08}
          flowStrength={0.25}
        />
        
      </div>
<div
        className="pointer-events-none absolute bottom-0 left-0 right-0 z-0 rotate-180 "
        style={{
          height: '68vh',
          maskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)',
        }}
      >
        <LaserFlow
          color="var(--accent)"
          flowSpeed={0}
          verticalSizing={1}
          horizontalSizing={0.2}
          fogIntensity={0}
          fogScale={0}
          wispIntensity={2}
          wispDensity={2}
          decay={2}
          falloffStart={0.5}
          horizontalBeamOffset={0.01}
          verticalBeamOffset={0.02}
          flowStrength={0.25}
        />
        
      </div>
      {/* Bottom downward cone glow */}
      <div
        className="pointer-events-none absolute z-0"
        style={{
          top: '52vh',
          left: '50%',
          transform: 'translateX(-50%)',
          width: 700,
          height: 360,
          background: 'radial-gradient(ellipse 35% 80% at 50% 0%, rgba(var(--accent-rgb),0.22) 0%, rgba(var(--accent-rgb),0.08) 50%, transparent 80%)',
        }}
      />

      <ToolNav />

      {/* Page-specific control: transcription history toggle */}
      <div dir="ltr" className="relative z-10 flex justify-center -mt-3 mb-1">
        <button
          onClick={() => setHistoryOpen(o => !o)}
          aria-expanded={historyOpen}
          aria-controls="transcription-history-panel"
          aria-label="Transcription history"
          className="flex items-center gap-2 px-5 py-2 rounded-full border text-sm font-light tracking-wide transition-all min-h-[40px]"
          style={{
            borderColor: historyOpen ? 'rgba(var(--accent-rgb),0.55)' : 'rgba(var(--fg-rgb),0.10)',
            background:  historyOpen ? 'rgba(var(--accent-rgb),0.10)' : 'rgba(0,0,0,0.25)',
            color:       historyOpen ? '#fff' : 'var(--text-secondary)',
          }}
        >
          <Clock className="h-4 w-4" aria-hidden="true" /> {t('tr_history')}{history.length ? ` (${history.length})` : ''}
        </button>
      </div>

      {/* ── History drawer ──────────────────────────────────────────────── */}
      <AnimatePresence>
        {historyOpen && (
          <>
            {/* backdrop */}
            <motion.div
              className="fixed inset-0 z-30"
              style={{ background: 'var(--overlay-bg)' }}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setHistoryOpen(false)}
            />
            {/* panel */}
            <motion.div
              id="transcription-history-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Transcription history"
              className="fixed top-[10vh] right-[1vh] bottom-[1vh] z-40 flex flex-col"
              style={{
                width: 340,
                background: 'rgba(7,11,20,0.97)',
                border: '1px solid rgba(var(--accent-rgb),0.15)',
                backdropFilter: 'blur(20px)',
                borderRadius: '20px',
              }}
              initial={{ x: 340 }} animate={{ x: 0 }} exit={{ x: 340 }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
            >
              {/* header */}
              <div className="flex items-center justify-between px-6 py-5" style={{ borderBottom: '1px solid rgba(var(--fg-rgb),0.06)' }}>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                  <span className="text-sm font-light text-[var(--text-primary)] tracking-wide">{t('tr_recent_hist')}</span>
                </div>
                <button
                  onClick={() => setHistoryOpen(false)}
                  aria-label="Close history panel"
                  className="icon-btn hover:text-[var(--text-primary)] transition-colors"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* list */}
              <div className="flex-1 overflow-y-auto py-3 px-3">
                {history.length === 0 ? (
                  <p className="text-center py-16 text-sm" style={{ color: 'rgba(var(--fg-rgb),0.22)' }}>{t('tr_no_hist')}</p>
                ) : (
                  history.map((item, idx) => (
                    <motion.article
                      key={item.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      className="group relative rounded-2xl mb-2 transition-all"
                      style={{
                        border: '1px solid rgba(var(--fg-rgb),0.06)',
                        background: 'rgba(var(--fg-rgb),0.03)',
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(var(--accent-rgb),0.06)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'rgba(var(--fg-rgb),0.03)')}
                    >
                      <button
                        className="w-full text-left px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(var(--accent-rgb),0.5)] rounded-2xl"
                        onClick={() => loadFromHistory(item)}
                        aria-label={`Load transcript: ${item.title || t('tr_untitled')}`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <p className="text-xs font-medium text-[var(--text-primary)] truncate flex-1" style={{ maxWidth: 200 }}>
                            {item.title || t('tr_untitled')}
                          </p>
                        </div>
                        <p className="text-xs leading-relaxed line-clamp-2" style={{ color: 'rgba(var(--fg-rgb),0.70)' }} dir="auto">
                          {item.resultText || '—'}
                        </p>
                        <div className="flex items-center gap-3 mt-2">
                          {item.langDetected && (
                            <span className="text-[11px] px-2 py-0.5 rounded-full" style={{ background: 'rgba(var(--accent-rgb),0.12)', color: 'var(--accent)' }}>
                              {item.langDetected}
                            </span>
                          )}
                          <time
                            dateTime={item.createdAt}
                            className="text-[11px]"
                            style={{ color: 'rgba(var(--fg-rgb),0.55)' }}
                          >
                            {new Date(item.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </time>
                        </div>
                      </button>
                      <button
                        onClick={e => { e.stopPropagation(); deleteFromHistory(item.id) }}
                        aria-label={`Delete transcript: ${item.title || t('tr_untitled')}`}
                        className="absolute top-3 right-3 icon-btn opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
                        style={{ color: 'var(--text-secondary)', minWidth: 28, minHeight: 28 }}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </motion.article>
                  ))
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Always-present audio element — must be outside step conditionals so ref is stable */}
      <audio ref={audioRef} preload="auto" className="hidden" />

      {/* ── Main ───────────────────────────────────────────────────────── */}
      <main className="relative z-10 flex flex-col items-center px-6 pb-40 translate-y-20 ">
        <AnimatePresence mode="wait">

          {/* ── Upload ── */}
          {step === 'upload' && (
            <motion.div
              key="upload"
              className="w-full max-w-3xl flex flex-col items-center"
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
            >
              <div className="text-center mb-14 mt-6">
                <h1
                  className="text-6xl font-bold text-[var(--text-primary)] mb-5 leading-tight"
                  style={{ fontFamily: 'var(--font-alakhbar)', letterSpacing: '-0.01em' }}
                >
                  {t('tr_headline')}
                </h1>
                <p className="font-light" style={{ color: 'rgba(var(--fg-rgb),0.72)', fontSize: 18 }}>
                  {t('tr_tagline')}
                </p>
              </div>

              {/* Upload drop zone */}
              <div
                role="button"
                tabIndex={0}
                aria-label="Upload audio or video file — click or drag and drop"
                className="w-full rounded-3xl border cursor-pointer transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[rgba(var(--accent-rgb),0.6)]"
                style={{
                  borderColor: dragOver ? 'rgba(var(--accent-rgb),1)' : 'rgba(var(--accent-rgb),1)',
                  background:  dragOver ? 'rgba(var(--accent-rgb),1)' : 'rgba(8,12,22,1)',
                  boxShadow:   dragOver
                    ? '0 0 60px rgba(var(--accent-rgb),0.25), 0 0 0 1px rgba(var(--accent-rgb),0.3)'
                    : '0 0 30px rgba(var(--accent-rgb),0.12), 0 0 0 1px rgba(var(--accent-rgb),0.08)',
                }}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files) }}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef.current?.click() } }}
              >
                <div className="flex flex-col items-center justify-center py-16 gap-5">
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center"
                    style={{ border: '1px solid rgba(var(--fg-rgb),0.10)', background: 'rgba(var(--fg-rgb),0.04)' }}
                  >
                    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="rgba(var(--fg-rgb),0.5)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                    </svg>
                  </div>
                  <div className="text-center">
                    <p className="text-[var(--text-primary)] font-medium text-base">{t('tr_drop')}</p>
                    <p className="text-sm mt-1" style={{ color: 'rgba(var(--fg-rgb),0.60)' }}>audio/, video/</p>
                  </div>
                </div>
                <input
                  ref={fileInputRef} type="file" accept="audio/*,video/*" className="hidden"
                  onChange={(e) => e.target.files && handleFiles(e.target.files)}
                />
              </div>

              {uploadErr && (
                <div
                  className="mt-4 flex items-center gap-2 text-sm rounded-2xl px-5 py-3 w-full"
                  style={{ color: 'var(--danger)', background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.20)' }}
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {uploadErr}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Processing ── */}
          {step === 'processing' && (
            <motion.div
              key="processing"
              className="w-full max-w-3xl flex flex-col items-center mt-16 "
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
              transition={{ duration: 0.35 }}
            >
              <div className="text-center mb-12">
                <h1
                  className="text-5xl font-bold text-[var(--text-primary)]"
                  style={{ fontFamily: 'var(--font-alakhbar)', letterSpacing: '-0.01em' }}
                >
                  {t('tr_headline')}
                </h1>
              </div>

              <div
                className="w-full rounded-3xl flex flex-col items-center gap-7 py-14 translate-y-[10%]"
                style={{
                  border: '1px solid rgba(var(--accent-rgb),0.28)',
                  background: 'rgba(7,9,15,1)',
                  boxShadow: '0 0 25px rgba(var(--accent-rgb),0.07)',
                }}
              >
                <Loader2 className="h-12 w-12 animate-spin" style={{ color: 'var(--accent)' }} />
                <p style={{ color: 'rgba(var(--fg-rgb),0.60)', fontSize: 16 }}>
                  {t('tr_processing_lbl', { file: fileName })}
                </p>
                <div className="w-full max-w-sm rounded-full overflow-hidden" style={{ background: 'rgba(var(--fg-rgb),0.06)', height: 4 }}>
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: 'linear-gradient(90deg, var(--accent), var(--accent))' }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.4 }}
                  />
                </div>
                <p style={{ color: 'rgba(var(--fg-rgb),0.60)', fontSize: 13 }} aria-live="polite" aria-atomic="true">{Math.round(progress)}%</p>
              </div>
            </motion.div>
          )}

          {/* ── Review ── */}
          {step === 'review' && (
            <motion.div
              key="review"
              className="w-full max-w-4xl mt-2"
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <p className="text-sm font-light mb-3 ml-1" style={{ color: 'rgba(var(--fg-rgb),0.28)' }}>
                {t('tr_label')}
              </p>

              {/* Text panel — fixed height, scrollable, editable */}
              <div
                className="w-full rounded-3xl overflow-hidden"
                style={{
                  border: '1px solid rgba(var(--accent-rgb),0.35)',
                  background: 'rgba(7,9,15,0.88)',
                  boxShadow: '0 0 30px rgba(var(--accent-rgb),0.08)',
                }}
              >
                <div className={`grid ${hasSplitView ? 'grid-cols-2' : 'grid-cols-1'}`} style={{ height: 280 }}>
                  {/* Left: transcription (segments with highlight, editable) */}
                  <div
                    className="relative overflow-hidden"
                    style={{ borderRight: hasSplitView ? '1px solid rgba(var(--fg-rgb),0.06)' : 'none' }}
                  >
                    {/* segment highlight mode when audio playing and segments exist */}
                    {segments.length > 0 && !playing && editLeft === (resultText) ? (
                      <div
                        className="h-full overflow-y-auto p-6 leading-relaxed cursor-text"
                        style={{ fontSize: fontSize === 'base' ? 15 : 13 }}
                        dir="auto"
                        onClick={() => {
                          const ta = document.getElementById('left-editor') as HTMLTextAreaElement
                          ta?.focus()
                        }}
                      >
                        {segments.map((seg, i) => {
                          const isActive = i === activeIdx
                          return (
                            <span
                              key={i}
                              ref={isActive ? activeSegRef : undefined}
                              onClick={() => seekToSegment(i)}
                              className="cursor-pointer transition-all duration-150 rounded px-0.5"
                              style={{
                                color:      isActive ? '#fff' : 'rgba(var(--fg-rgb),0.70)',
                                background: isActive ? 'rgba(var(--accent-rgb),0.22)' : 'transparent',
                                fontWeight: isActive ? 500 : 400,
                              }}
                            >
                              {seg.text}{' '}
                            </span>
                          )
                        })}
                      </div>
                    ) : (
                      <textarea
                        id="left-editor"
                        value={editLeft}
                        onChange={(e) => setEditLeft(e.target.value)}
                        className="w-full h-full resize-none p-6 leading-relaxed bg-transparent outline-none"
                        style={{
                          fontSize: fontSize === 'base' ? 15 : 13,
                          color: 'rgba(var(--fg-rgb),0.78)',
                          fontFamily: 'var(--font-alakhbar)',
                        }}
                        dir="auto"
                        placeholder={t('tr_placeholder_l')}
                      />
                    )}
                  </div>

                  {/* Right: translation (editable) */}
                  {hasSplitView && (
                    <div className="relative overflow-hidden">
                      {translating ? (
                        <div className="flex items-center justify-center h-full">
                          <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--accent)' }} />
                        </div>
                      ) : (
                        <textarea
                          value={editRight}
                          onChange={(e) => setEditRight(e.target.value)}
                          className="w-full h-full resize-none p-6 leading-relaxed bg-transparent outline-none text-right"
                          style={{
                            fontSize: fontSize === 'base' ? 15 : 13,
                            color: 'rgba(var(--fg-rgb),0.78)',
                            fontFamily: 'var(--font-alakhbar)',
                          }}
                          dir="rtl"
                          placeholder={t('tr_placeholder_tr')}
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom bar: font size + time */}
                <div className="flex justify-between items-center px-5 py-2.5" style={{ borderTop: '1px solid rgba(var(--fg-rgb),0.05)' }}>
                  <span style={{ fontSize: 11, color: 'rgba(var(--fg-rgb),0.60)' }} aria-live="polite" aria-atomic="true">
                    {hasAudio && <time dateTime={`PT${Math.floor(currentTime)}S`}>{fmt(currentTime)} / {fmt(duration)}</time>}
                  </span>
                  <div className="flex items-center gap-2" role="group" aria-label="Font size">
                    <button
                      onClick={() => setFontSize('sm')}
                      aria-label="Small font size"
                      aria-pressed={fontSize === 'sm'}
                      className="min-w-[28px] min-h-[28px] flex items-center justify-center"
                      style={{ fontSize: 11, color: fontSize === 'sm' ? 'rgba(var(--fg-rgb),0.90)' : 'rgba(var(--fg-rgb),0.60)' }}
                    >T</button>
                    <button
                      onClick={() => setFontSize('base')}
                      aria-label="Large font size"
                      aria-pressed={fontSize === 'base'}
                      className="min-w-[28px] min-h-[28px] flex items-center justify-center"
                      style={{ fontSize: 16, color: fontSize === 'base' ? 'rgba(var(--fg-rgb),0.90)' : 'rgba(var(--fg-rgb),0.60)' }}
                    >T</button>
                  </div>
                </div>
              </div>

              {/* Controls bar */}
              <div
                className="mt-3 w-full rounded-3xl flex items-center gap-4 px-6 py-4"
                style={{
                  border: '1px solid rgba(var(--accent-rgb),0.18)',
                  background: 'rgba(7,9,15,0.88)',
                  boxShadow: '0 0 20px rgba(var(--accent-rgb),0.05)',
                }}
              >
                {/* Language tabs */}
                <div className="flex items-center gap-1">
                  {LANG_OPTS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => {
                        if (opt.value === language) return
                        setLanguage(opt.value)
                        handleRetranscribe(opt.value)
                      }}
                      aria-pressed={language === opt.value}
                      aria-label={`Retranscribe in ${opt.label}`}
                      className="px-3 py-1 rounded-full text-xs border transition-all min-h-[32px]"
                      style={{
                        borderColor: language === opt.value ? 'rgba(var(--fg-rgb),0.35)' : 'transparent',
                        background:  language === opt.value ? 'rgba(var(--fg-rgb),0.10)' : 'transparent',
                        color:       language === opt.value ? 'rgba(var(--fg-rgb),0.95)' : 'rgba(var(--fg-rgb),0.65)',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Divider */}
                <div className="w-px h-5 shrink-0" style={{ background: 'rgba(var(--fg-rgb),0.10)' }} />

                {/* Playback */}
                <div className="flex items-center gap-3">
                  <Skip10 direction="back" onClick={() => seek(-10)} />
                  <button
                    onClick={togglePlay}
                    disabled={!hasAudio}
                    aria-label={playing ? 'Pause audio' : 'Play audio'}
                    className="w-10 h-10 rounded-full flex items-center justify-center transition-all"
                    style={{
                      background: playing ? 'var(--accent)' : 'rgba(var(--accent-rgb),0.15)',
                      border: '1px solid rgba(var(--accent-rgb),0.50)',
                      opacity: hasAudio ? 1 : 0.4,
                    }}
                  >
                    {playing
                      ? <Pause className="h-4 w-4" style={{ color: '#000' }} aria-hidden="true" />
                      : <Play  className="h-4 w-4 ml-0.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                    }
                  </button>
                  <Skip10 direction="fwd" onClick={() => seek(10)} />
                  {/* Seek bar */}
                  {hasAudio && duration > 0 && (
                    <input
                      type="range" min={0} max={duration} step={0.1}
                      value={currentTime}
                      aria-label="Audio position"
                      aria-valuetext={`${fmt(currentTime)} of ${fmt(duration)}`}
                      onChange={(e) => {
                        const t = parseFloat(e.target.value)
                        if (audioRef.current) audioRef.current.currentTime = t
                        setCurrentTime(t)
                      }}
                      className="w-28 h-1 rounded-full appearance-none cursor-pointer"
                      style={{ accentColor: 'var(--accent)', background: `linear-gradient(to right, var(--accent) ${(currentTime/duration)*100}%, rgba(var(--fg-rgb),0.12) 0%)` }}
                    />
                  )}
                </div>

                {/* Divider */}
                <div className="w-px h-5 shrink-0" style={{ background: 'rgba(var(--fg-rgb),0.10)' }} />

                {/* Actions */}
                <div className="flex items-center gap-5 ml-auto">
                  <button
                    onClick={copyText}
                    aria-label="Copy transcript text"
                    className="flex items-center gap-1.5 text-sm font-light transition-colors"
                    style={{ color: 'var(--text-secondary)' }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = '#fff')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-secondary)')}
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span className="lowercase">{t('copy')}</span>
                  </button>

                  {/* Translate dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => setTranslateOpen(!translateOpen)}
                      aria-label="Translate transcript"
                      aria-expanded={translateOpen}
                      aria-haspopup="menu"
                      className="flex items-center gap-1.5 px-4 py-2 rounded-full border text-sm font-light transition-all min-h-[36px]"
                      style={{
                        borderColor: translateOpen ? 'rgba(var(--accent-rgb),0.55)' : 'rgba(var(--fg-rgb),0.10)',
                        background:  translateOpen ? 'rgba(var(--accent-rgb),0.10)' : 'transparent',
                        color:       translateOpen ? '#fff' : 'var(--text-secondary)',
                      }}
                    >
                      <Globe2 className="h-4 w-4" aria-hidden="true" />
                      <span className="lowercase">{t('translate')}</span>
                    </button>

                    <AnimatePresence>
                      {translateOpen && (
                        <motion.div
                          className="absolute right-0 rounded-2xl overflow-hidden"
                          style={{
                            bottom: 'calc(100% + 8px)',
                            minWidth: 150,
                            background: 'var(--bg-2)',
                            border: '1px solid rgba(var(--fg-rgb),0.10)',
                            boxShadow: '0 12px 40px rgba(0,0,0,0.6)',
                          }}
                          initial={{ opacity: 0, y: 8, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 8, scale: 0.95 }}
                          transition={{ duration: 0.15 }}
                        >
                          {TRANSLATE_LANGS.map((lang) => (
                            <button
                              key={lang.value}
                              onClick={() => handleTranslate(lang.value)}
                              className="w-full px-5 py-3 text-sm font-light transition-colors text-left"
                              dir={lang.value === 'ar' ? 'rtl' : 'ltr'}
                              style={{ color: 'rgba(var(--fg-rgb),0.65)' }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.background = 'rgba(var(--fg-rgb),0.06)'
                                e.currentTarget.style.color = '#fff'
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.background = 'transparent'
                                e.currentTarget.style.color = 'rgba(var(--fg-rgb),0.65)'
                              }}
                            >
                              {lang.label}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Download */}
                  <button
                    onClick={exportText}
                    aria-label="Download transcript as text file"
                    className="w-10 h-10 rounded-full flex items-center justify-center transition-all"
                    style={{
                      border: '1px solid rgba(var(--accent-rgb),0.35)',
                      background: 'rgba(var(--accent-rgb),0.12)',
                      color: 'var(--accent)',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(var(--accent-rgb),0.22)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(var(--accent-rgb),0.12)')}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── Bottom step bar ─────────────────────────────────────────────── */}
      <div className="fixed bottom-0 left-0 right-0 z-20 flex justify-center pb-7 px-8">
        <div className="flex items-center">
          <StepPill
            num={1} label={t('tr_step1')}
            icon={
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
              </svg>
            }
            active={stepIndex >= 0} current={step === 'upload'}
          />
          <DottedConnector active={stepIndex >= 1} />
          <StepPill
            num={2} label={t('tr_step2')}
            icon={<Loader2 className={`h-4 w-4 ${step === 'processing' ? 'animate-spin' : ''}`} />}
            active={stepIndex >= 1} current={step === 'processing'}
          />
          <DottedConnector active={stepIndex >= 2} />
          <StepPill
            num={3} label={t('tr_step3')}
            icon={
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.477 0 8.268 2.943 9.542 7-1.274 4.057-5.065 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            }
            active={stepIndex >= 2} current={step === 'review'}
          />
        </div>
      </div>
    </div>
  )
}
