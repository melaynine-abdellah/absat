'use client'

import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import dynamic from 'next/dynamic'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LogOut, User, LayoutGrid, Loader2, AlertCircle, Download,
  AudioLines, UploadCloud, Film, Music, Trash2, Plus, Subtitles,
} from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { dubbingApi, mediaApi } from '@/lib/api'
import { clearAuth } from '@/lib/auth'
import { useTranslation, Lang } from '@/lib/i18n'
import ToolNav from '@/components/layout/ToolNav'

const BeamFallback = () => (
  <div style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'center', overflow: 'hidden' }}>
    <div style={{ position: 'absolute', top: 0, width: 2, height: '55%', background: 'linear-gradient(to bottom, rgba(var(--accent-rgb),0.85) 0%, rgba(var(--accent-rgb),0) 100%)', boxShadow: '0 0 12px 3px rgba(var(--accent-rgb),0.35), 0 0 40px 8px rgba(var(--accent-rgb),0.12)' }} />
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

/* ── Types ──────────────────────────────────────────────────────────────── */
interface Segment { start: number; end: number; original: string; translated: string }
interface Voice   { id: string; label: string; gender: string }
interface DubJob {
  id: number
  title: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  source_language: string
  target_language: string
  voice: string
  language_detected: string
  segments: Segment[]
  output_url: string | null
  subtitle_url: string | null
  error_message: string
  created_at: string
  media_asset_detail?: { mime_type?: string; asset_type?: string }
}

type Step = 'setup' | 'processing' | 'result'

const SOURCE_LANGS = (autoLabel: string) => [
  { value: 'auto', label: autoLabel },
  { value: 'ar',   label: 'العربية' },
  { value: 'en',   label: 'English' },
  { value: 'fr',   label: 'Français' },
]
const TARGET_LANGS = [
  { value: 'ar', label: 'العربية' },
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'Français' },
]

/* ── Field shell ────────────────────────────────────────────────────────── */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-xs font-medium tracking-wide" style={{ color: 'var(--text-secondary)' }}>{label}</span>
      {children}
    </label>
  )
}

const selectStyle: React.CSSProperties = {
  background: 'var(--bg-3)',
  border: '1px solid rgba(var(--fg-rgb),0.12)',
  color: 'var(--text-primary)',
  borderRadius: 12,
  padding: '10px 14px',
  fontSize: 14,
  outline: 'none',
  appearance: 'none',
}

function fmt(s: number) {
  const m = Math.floor(s / 60); const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}

/* ═══════════════════════════════════════════════════════════════════════════ */
export default function DubbingPage() {
  const router = useRouter()
  const { t, lang, setLang } = useTranslation()

  const [step,         setStep]         = useState<Step>('setup')
  const [fileName,     setFileName]     = useState('')
  const [isVideo,      setIsVideo]      = useState(true)
  const [sourceLang,   setSourceLang]   = useState('auto')
  const [targetLang,   setTargetLang]   = useState('ar')
  const [voice,        setVoice]        = useState('')
  const [voices,       setVoices]       = useState<Record<string, Voice[]>>({})
  const [error,        setError]        = useState('')
  const [progress,     setProgress]     = useState(0)
  const [dragOver,     setDragOver]     = useState(false)
  const [pendingFile,  setPendingFile]  = useState<File | null>(null)
  const [activeJob,    setActiveJob]    = useState<DubJob | null>(null)
  const [jobs,         setJobs]         = useState<DubJob[]>([])

  const pollRef     = useRef<ReturnType<typeof setInterval> | null>(null)
  const progressRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const stopPolling = useCallback(() => {
    if (pollRef.current)     { clearInterval(pollRef.current);     pollRef.current = null }
    if (progressRef.current) { clearInterval(progressRef.current); progressRef.current = null }
  }, [])

  useEffect(() => () => stopPolling(), [stopPolling])

  /* Load voices + job history */
  useEffect(() => {
    dubbingApi.voices().then(r => setVoices(r.data)).catch(() => {})
    refreshJobs()
  }, [])

  /* Default voice when target language / voices change */
  const targetVoices = useMemo(() => voices[targetLang] ?? [], [voices, targetLang])
  useEffect(() => {
    if (targetVoices.length && !targetVoices.some(v => v.id === voice)) {
      setVoice(targetVoices[0].id)
    }
  }, [targetVoices]) // eslint-disable-line react-hooks/exhaustive-deps

  async function refreshJobs() {
    try {
      const { data } = await dubbingApi.list()
      setJobs(Array.isArray(data) ? data : data.results ?? [])
    } catch { /* silent */ }
  }

  function fakeProgressTo(target: number) {
    if (progressRef.current) clearInterval(progressRef.current)
    progressRef.current = setInterval(() => {
      setProgress(p => {
        if (p >= target) { clearInterval(progressRef.current!); return p }
        return Math.min(p + 1, target)
      })
    }, 400)
  }

  function pickFile(file: File | undefined) {
    if (!file) return
    setError('')
    setPendingFile(file)
    setFileName(file.name)
    setIsVideo(file.type.startsWith('video/'))
  }

  async function startDubbing() {
    if (!pendingFile) { fileInputRef.current?.click(); return }
    setError(''); setProgress(5); setStep('processing'); stopPolling()
    try {
      const fd = new FormData()
      fd.append('file', pendingFile); fd.append('title', pendingFile.name)
      fakeProgressTo(30)
      const mediaRes = await mediaApi.upload(fd)
      const assetId: number = mediaRes.data.id
      setProgress(35); fakeProgressTo(60)
      const jobRes = await dubbingApi.create({
        title: pendingFile.name,
        media_asset: assetId,
        source_language: sourceLang,
        target_language: targetLang,
        voice,
      })
      setProgress(62)
      pollUntilDone(jobRes.data.id)
    } catch (err: unknown) {
      stopPolling()
      const d = (err as { response?: { data?: { detail?: string; media_asset?: string[]; non_field_errors?: string[] } } })?.response?.data
      setError(d?.detail ?? d?.media_asset?.[0] ?? d?.non_field_errors?.[0] ?? 'Upload failed.')
      setStep('setup')
    }
  }

  function pollUntilDone(id: number) {
    fakeProgressTo(90)
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await dubbingApi.get(id)
        if (data.status === 'completed') {
          stopPolling(); setProgress(100)
          setActiveJob(data); refreshJobs()
          setTimeout(() => setStep('result'), 500)
        } else if (data.status === 'failed') {
          stopPolling()
          setError(data.error_message || t('dub_failed'))
          setStep('setup')
        }
      } catch { /* network blip */ }
    }, 3000)
  }

  async function deleteJob(id: number) {
    try { await dubbingApi.remove(id) } catch { /* silent */ }
    setJobs(prev => prev.filter(j => j.id !== id))
    if (activeJob?.id === id) reset()
  }

  function openJob(job: DubJob) {
    if (job.status !== 'completed') return
    stopPolling()
    setActiveJob(job)
    setIsVideo((job.media_asset_detail?.asset_type === 'video') ||
               (job.media_asset_detail?.mime_type ?? '').startsWith('video/') ||
               (job.output_url ?? '').endsWith('.mp4'))
    setStep('result')
  }

  function reset() {
    stopPolling()
    setStep('setup'); setProgress(0); setFileName(''); setPendingFile(null)
    setActiveJob(null); setError('')
  }

  function logout() { clearAuth(); router.push('/login') }

  /* ── Render ──────────────────────────────────────────────────────────── */
  return (
    <div className="relative min-h-screen overflow-x-hidden rail-offset"
      style={{ background: 'linear-gradient(180deg, var(--bg-0) 0%, var(--bg-1) 60%, var(--bg-0) 100%)' }}>

      {/* DotField texture */}
      <div className="pointer-events-none absolute inset-0 z-0" style={{ opacity: 0.55 }}>
        <DotField dotRadius={2} dotSpacing={24} gradientFrom="rgba(var(--accent-rgb),0.1)"
          gradientTo="rgba(0,80,200,0.5)" bulgeOnly bulgeStrength={90} cursorRadius={260}
          glowColor="rgba(var(--accent-rgb),0.1)" glowRadius={120} waveAmplitude={2} />
      </div>

      {/* LaserFlow top beam */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-0"
        style={{ height: '60vh', maskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)' }}>
        <LaserFlow color="var(--accent)" flowSpeed={1} verticalSizing={1} horizontalSizing={0.2}
          fogIntensity={0} fogScale={0} wispIntensity={2} wispDensity={2} decay={2}
          falloffStart={0.5} horizontalBeamOffset={-0.01} verticalBeamOffset={-0.08} flowStrength={0.25} />
      </div>

      <ToolNav />

      {/* Content */}
      <main className="relative z-10 mx-auto w-full max-w-5xl px-6 pb-24">
        {/* Header */}
        <div className="text-center mb-10 mt-4">
          <div className="inline-flex items-center justify-center mb-4 h-14 w-14 rounded-2xl"
            style={{ background: 'rgba(var(--accent-rgb),0.10)', border: '1px solid rgba(var(--accent-rgb),0.30)' }}>
            <AudioLines className="h-7 w-7" style={{ color: 'var(--accent)' }} />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">{t('dub_title')}</h1>
          <p className="mt-2 text-sm" style={{ color: 'rgba(var(--fg-rgb),0.5)' }}>{t('dub_subtitle')}</p>
        </div>

        <AnimatePresence mode="wait">
          {/* ── SETUP ── */}
          {step === 'setup' && (
            <motion.div key="setup" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
              {/* Drop zone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); pickFile(e.dataTransfer.files?.[0]) }}
                className="cursor-pointer rounded-2xl flex flex-col items-center justify-center text-center py-14 px-6 transition-all"
                style={{
                  border: `1.5px dashed ${dragOver ? 'rgba(var(--accent-rgb),0.7)' : pendingFile ? 'rgba(var(--accent-rgb),0.4)' : 'rgba(var(--fg-rgb),0.15)'}`,
                  background: dragOver ? 'rgba(var(--accent-rgb),0.06)' : 'rgba(var(--fg-rgb),0.02)',
                }}
              >
                {pendingFile ? (
                  <>
                    {isVideo ? <Film className="h-10 w-10 mb-3" style={{ color: 'var(--accent)' }} />
                             : <Music className="h-10 w-10 mb-3" style={{ color: 'var(--accent)' }} />}
                    <p className="text-[var(--text-primary)] font-medium">{fileName}</p>
                    <p className="text-xs mt-1" style={{ color: 'rgba(var(--fg-rgb),0.4)' }}>{t('dub_browse')}</p>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-10 w-10 mb-3" style={{ color: 'rgba(var(--fg-rgb),0.4)' }} />
                    <p className="text-[var(--text-primary)] font-medium">{t('dub_drop')}</p>
                    <p className="text-xs mt-1" style={{ color: 'rgba(var(--fg-rgb),0.4)' }}>{t('dub_browse')}</p>
                  </>
                )}
                <input ref={fileInputRef} type="file" accept="audio/*,video/*" hidden
                  onChange={(e) => pickFile(e.target.files?.[0])} />
              </div>

              {/* Controls */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                <Field label={t('dub_source_lang')}>
                  <select value={sourceLang} onChange={(e) => setSourceLang(e.target.value)} style={selectStyle}>
                    {SOURCE_LANGS(t('dub_auto')).map(o => <option key={o.value} value={o.value} style={{ background: 'var(--bg-2)' }}>{o.label}</option>)}
                  </select>
                </Field>
                <Field label={t('dub_target_lang')}>
                  <select value={targetLang} onChange={(e) => setTargetLang(e.target.value)} style={selectStyle}>
                    {TARGET_LANGS.map(o => <option key={o.value} value={o.value} style={{ background: 'var(--bg-2)' }}>{o.label}</option>)}
                  </select>
                </Field>
                <Field label={t('dub_voice')}>
                  <select value={voice} onChange={(e) => setVoice(e.target.value)} style={selectStyle}>
                    {targetVoices.map(v => <option key={v.id} value={v.id} style={{ background: 'var(--bg-2)' }}>{v.label}</option>)}
                  </select>
                </Field>
              </div>

              {error && (
                <div className="flex items-center gap-2 mt-5 text-sm rounded-xl px-4 py-3"
                  style={{ background: 'rgba(255,60,60,0.08)', border: '1px solid rgba(255,60,60,0.25)', color: '#ff8a8a' }}>
                  <AlertCircle className="h-4 w-4 shrink-0" /> {error}
                </div>
              )}

              <button onClick={startDubbing}
                className="w-full mt-6 flex items-center justify-center gap-2 rounded-xl py-3.5 font-semibold transition-all"
                style={{ background: pendingFile ? 'linear-gradient(90deg, var(--accent-hover), var(--accent))' : 'rgba(var(--fg-rgb),0.06)',
                         color: pendingFile ? 'var(--primary-foreground)' : 'rgba(var(--fg-rgb),0.4)',
                         boxShadow: pendingFile ? '0 0 24px rgba(var(--accent-rgb),0.25)' : 'none' }}>
                <AudioLines className="h-4 w-4" /> {t('dub_start')}
              </button>

              {/* Job history */}
              <JobList jobs={jobs} t={t} onOpen={openJob} onDelete={deleteJob} />
            </motion.div>
          )}

          {/* ── PROCESSING ── */}
          {step === 'processing' && (
            <motion.div key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center text-center py-20">
              <Loader2 className="h-10 w-10 animate-spin mb-5" style={{ color: 'var(--accent)' }} />
              <p className="text-[var(--text-primary)] font-medium text-lg">{t('dub_processing')}</p>
              <p className="text-sm mt-2 max-w-md" style={{ color: 'rgba(var(--fg-rgb),0.45)' }}>{t('dub_processing_hint')}</p>
              <div className="w-full max-w-md mt-8 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(var(--fg-rgb),0.08)' }}>
                <motion.div className="h-full" style={{ background: 'linear-gradient(90deg, var(--accent-hover), var(--accent))' }}
                  animate={{ width: `${progress}%` }} transition={{ ease: 'easeOut' }} />
              </div>
              <p className="text-xs mt-2" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>{progress}%</p>
            </motion.div>
          )}

          {/* ── RESULT ── */}
          {step === 'result' && activeJob && (
            <motion.div key="result" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {/* Player */}
              <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(var(--fg-rgb),0.10)', background: 'var(--bg-3)' }}>
                {activeJob.output_url && (isVideo ? (
                  <video src={activeJob.output_url} controls className="w-full max-h-[460px] bg-black" />
                ) : (
                  <div className="p-8 flex flex-col items-center gap-4">
                    <Music className="h-10 w-10" style={{ color: 'var(--accent)' }} />
                    <audio src={activeJob.output_url} controls className="w-full" />
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3 mt-5">
                {activeJob.output_url && (
                  <a href={activeJob.output_url} download
                    className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium"
                    style={{ background: 'rgba(var(--accent-rgb),0.12)', border: '1px solid rgba(var(--accent-rgb),0.35)', color: 'var(--accent)' }}>
                    <Download className="h-4 w-4" /> {isVideo ? t('dub_download_video') : t('dub_download_audio')}
                  </a>
                )}
                {activeJob.subtitle_url && (
                  <a href={activeJob.subtitle_url} download
                    className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium"
                    style={{ background: 'rgba(var(--fg-rgb),0.05)', border: '1px solid rgba(var(--fg-rgb),0.12)', color: 'rgba(var(--fg-rgb),0.8)' }}>
                    <Subtitles className="h-4 w-4" /> {t('dub_download_srt')}
                  </a>
                )}
                <button onClick={reset}
                  className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ml-auto"
                  style={{ background: 'linear-gradient(90deg, var(--accent-hover), var(--accent))', color: 'var(--primary-foreground)' }}>
                  <Plus className="h-4 w-4" /> {t('dub_new')}
                </button>
              </div>

              {/* Segments table */}
              {activeJob.segments?.length > 0 && (
                <div className="mt-8">
                  <h3 className="text-sm font-semibold mb-3" style={{ color: 'rgba(var(--fg-rgb),0.7)' }}>
                    {t('dub_segments')} · {activeJob.segments.length}
                  </h3>
                  <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(var(--fg-rgb),0.10)' }}>
                    {activeJob.segments.map((seg, i) => (
                      <div key={i} className="grid grid-cols-[64px_1fr_1fr] gap-3 px-4 py-3 text-sm"
                        style={{ borderTop: i ? '1px solid rgba(var(--fg-rgb),0.06)' : 'none', background: i % 2 ? 'rgba(var(--fg-rgb),0.015)' : 'transparent' }}>
                        <span className="font-mono text-xs pt-0.5" style={{ color: 'rgba(var(--accent-rgb),0.7)' }}>{fmt(seg.start)}</span>
                        <span style={{ color: 'rgba(var(--fg-rgb),0.5)' }}>{seg.original}</span>
                        <span className="text-[var(--text-primary)]">{seg.translated}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}

/* ── Job history list ───────────────────────────────────────────────────── */
function JobList({ jobs, t, onOpen, onDelete }: {
  jobs: DubJob[]; t: (k: any) => string; onOpen: (j: DubJob) => void; onDelete: (id: number) => void // eslint-disable-line @typescript-eslint/no-explicit-any
}) {
  return (
    <div className="mt-12">
      <h3 className="text-sm font-semibold mb-3" style={{ color: 'rgba(var(--fg-rgb),0.7)' }}>{t('dub_jobs')}</h3>
      {jobs.length === 0 ? (
        <p className="text-sm py-6 text-center" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>{t('dub_empty')}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {jobs.map(job => (
            <div key={job.id}
              onClick={() => onOpen(job)}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-all ${job.status === 'completed' ? 'cursor-pointer hover:bg-[rgba(var(--fg-rgb),0.05)]' : ''}`}
              style={{ background: 'rgba(var(--fg-rgb),0.025)', border: '1px solid rgba(var(--fg-rgb),0.07)' }}>
              <AudioLines className="h-4 w-4 shrink-0" style={{ color: 'rgba(var(--accent-rgb),0.7)' }} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[var(--text-primary)] truncate">{job.title}</p>
                <p className="text-xs" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>
                  {job.source_language} → {job.target_language.toUpperCase()}
                </p>
              </div>
              <StatusBadge status={job.status} t={t} />
              <button onClick={(e) => { e.stopPropagation(); onDelete(job.id) }}
                className="p-1.5 rounded-lg transition-colors hover:bg-[rgba(var(--fg-rgb),0.10)]" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function StatusBadge({ status, t }: { status: DubJob['status']; t: (k: any) => string }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const map: Record<DubJob['status'], { label: string; color: string; bg: string }> = {
    pending:    { label: '…',           color: '#ffd27a', bg: 'rgba(255,180,0,0.12)' },
    processing: { label: t('dub_processing'), color: '#7ad0ff', bg: 'rgba(var(--accent-rgb),0.12)' },
    completed:  { label: '✓',           color: '#7affb0', bg: 'rgba(0,255,140,0.10)' },
    failed:     { label: '✕',           color: '#ff8a8a', bg: 'rgba(255,60,60,0.12)' },
  }
  const s = map[status]
  return (
    <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap"
      style={{ color: s.color, background: s.bg }}>
      {status === 'processing' && <Loader2 className="h-3 w-3 animate-spin" />}
      {s.label}
    </span>
  )
}
