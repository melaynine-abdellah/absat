'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Loader2, AlertCircle, Download,
  Scissors, UploadCloud, Film, Youtube, Trash2, Plus, Flame, Quote,
} from 'lucide-react'
import { shortsApi, mediaApi } from '@/lib/api'
import { useTranslation, DictKey } from '@/lib/i18n'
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
interface Clip {
  id: number
  order: number
  title: string
  start_time: number
  end_time: number
  duration: number
  score: number
  hook_sentence: string
  virality_reason: string
  output_url: string | null
  error_message: string
}
interface ShortsJob {
  id: number
  title: string
  source_type: 'asset' | 'youtube'
  youtube_url: string
  num_clips: number
  aspect_ratio: string
  language: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  stage: string
  content_type: string
  language_detected: string
  duration_seconds: number | null
  clips: Clip[]
  error_message: string
  created_at: string
}

type Step = 'setup' | 'live'
type SourceMode = 'asset' | 'youtube'

const LANGS = (autoLabel: string) => [
  { value: 'auto', label: autoLabel },
  { value: 'ar',   label: 'العربية' },
  { value: 'en',   label: 'English' },
  { value: 'fr',   label: 'Français' },
]
const ASPECTS = [
  { value: '9:16', label: '9:16' },
  { value: '1:1',  label: '1:1' },
  { value: '4:5',  label: '4:5' },
]

const STAGE_KEY: Record<string, DictKey> = {
  preparing:    'sh_stage_preparing',
  downloading:  'sh_stage_downloading',
  transcribing: 'sh_stage_transcribing',
  translating:  'sh_stage_translating',
  analyzing:    'sh_stage_analyzing',
  rendering:    'sh_stage_rendering',
}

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
function aspectCss(a: string) {
  return a === '1:1' ? '1 / 1' : a === '4:5' ? '4 / 5' : '9 / 16'
}

/* ═══════════════════════════════════════════════════════════════════════════ */
export default function ShortsPage() {
  const { t } = useTranslation()

  const [step,        setStep]        = useState<Step>('setup')
  const [sourceMode,  setSourceMode]  = useState<SourceMode>('asset')
  const [fileName,    setFileName]    = useState('')
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [youtubeUrl,  setYoutubeUrl]  = useState('')
  const [numClips,    setNumClips]    = useState(3)
  const [aspect,      setAspect]      = useState('9:16')
  const [language,    setLanguage]    = useState('auto')
  const [error,       setError]       = useState('')
  const [dragOver,    setDragOver]    = useState(false)
  const [activeJob,   setActiveJob]   = useState<ShortsJob | null>(null)
  const [jobs,        setJobs]        = useState<ShortsJob[]>([])

  const pollRef      = useRef<ReturnType<typeof setInterval> | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const stopPolling = useCallback(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null }
  }, [])

  useEffect(() => () => stopPolling(), [stopPolling])
  useEffect(() => { refreshJobs() }, [])

  async function refreshJobs() {
    try {
      const { data } = await shortsApi.list()
      setJobs(Array.isArray(data) ? data : data.results ?? [])
    } catch { /* silent */ }
  }

  function pickFile(file: File | undefined) {
    if (!file) return
    if (!file.type.startsWith('video/')) { setError('Please select a video file.'); return }
    setError('')
    setPendingFile(file)
    setFileName(file.name)
  }

  const canStart = sourceMode === 'asset' ? !!pendingFile : youtubeUrl.trim().length > 8

  async function start() {
    if (!canStart) {
      if (sourceMode === 'asset') fileInputRef.current?.click()
      return
    }
    setError(''); stopPolling()
    // Seed a placeholder job so the live view can render skeletons immediately.
    setActiveJob({
      id: 0, title: '', source_type: sourceMode, youtube_url: youtubeUrl,
      num_clips: numClips, aspect_ratio: aspect, language, status: 'processing',
      stage: 'preparing', content_type: '', language_detected: '', duration_seconds: null,
      clips: [], error_message: '', created_at: '',
    })
    setStep('live')
    try {
      let payload: Record<string, unknown>
      if (sourceMode === 'asset' && pendingFile) {
        const fd = new FormData()
        fd.append('file', pendingFile); fd.append('title', pendingFile.name)
        const mediaRes = await mediaApi.upload(fd)
        payload = {
          title: pendingFile.name, source_type: 'asset', source_asset: mediaRes.data.id,
          num_clips: numClips, aspect_ratio: aspect, language,
        }
      } else {
        payload = {
          title: 'YouTube', source_type: 'youtube', youtube_url: youtubeUrl.trim(),
          num_clips: numClips, aspect_ratio: aspect, language,
        }
      }
      const jobRes = await shortsApi.create(payload)
      setActiveJob(jobRes.data)
      pollUntilDone(jobRes.data.id)
    } catch (err: unknown) {
      stopPolling()
      const d = (err as { response?: { data?: Record<string, unknown> } })?.response?.data
      const first = d ? (Object.values(d).flat() as string[])[0] : undefined
      setError((d?.detail as string) ?? first ?? 'Request failed.')
      setStep('setup'); setActiveJob(null)
    }
  }

  function pollUntilDone(id: number) {
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await shortsApi.get(id)
        setActiveJob(data)                      // progressive: clips fill in as they render
        if (data.status === 'completed') { stopPolling(); refreshJobs() }
        else if (data.status === 'failed') {
          stopPolling()
          setError(data.error_message || t('sh_failed'))
          refreshJobs()
        }
      } catch { /* network blip */ }
    }, 4000)
  }

  async function deleteJob(id: number) {
    try { await shortsApi.remove(id) } catch { /* silent */ }
    setJobs(prev => prev.filter(j => j.id !== id))
    if (activeJob?.id === id) reset()
  }

  function openJob(job: ShortsJob) {
    if (job.status !== 'completed' && job.status !== 'failed') return
    stopPolling()
    setActiveJob(job)
    setStep('live')
  }

  function reset() {
    stopPolling()
    setStep('setup'); setFileName(''); setPendingFile(null)
    setYoutubeUrl(''); setActiveJob(null); setError('')
  }

  /* ── Render ──────────────────────────────────────────────────────────── */
  return (
    <div className="relative min-h-screen overflow-x-hidden rail-offset"
      style={{ background: 'linear-gradient(180deg, var(--bg-0) 0%, var(--bg-1) 60%, var(--bg-0) 100%)' }}>

      <div className="pointer-events-none absolute inset-0 z-0" style={{ opacity: 0.55 }}>
        <DotField dotRadius={2} dotSpacing={24} gradientFrom="rgba(var(--accent-rgb),0.1)"
          gradientTo="rgba(0,80,200,0.5)" bulgeOnly bulgeStrength={90} cursorRadius={260}
          glowColor="rgba(var(--accent-rgb),0.1)" glowRadius={120} waveAmplitude={2} />
      </div>

      <div className="pointer-events-none absolute top-0 left-0 right-0 z-0"
        style={{ height: '60vh', maskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)' }}>
        <LaserFlow color="var(--accent)" flowSpeed={1} verticalSizing={1} horizontalSizing={0.2}
          fogIntensity={0} fogScale={0} wispIntensity={2} wispDensity={2} decay={2}
          falloffStart={0.5} horizontalBeamOffset={-0.01} verticalBeamOffset={-0.08} flowStrength={0.25} />
      </div>

      <ToolNav />

      <main className="relative z-10 mx-auto w-full max-w-5xl px-6 pb-24">
        <div className="text-center mb-10 mt-4">
          <div className="inline-flex items-center justify-center mb-4 h-14 w-14 rounded-2xl"
            style={{ background: 'rgba(var(--accent-rgb),0.10)', border: '1px solid rgba(var(--accent-rgb),0.30)' }}>
            <Scissors className="h-7 w-7" style={{ color: 'var(--accent)' }} />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">{t('sh_title')}</h1>
          <p className="mt-2 text-sm max-w-xl mx-auto" style={{ color: 'rgba(var(--fg-rgb),0.5)' }}>{t('sh_subtitle')}</p>
        </div>

        <AnimatePresence mode="wait">
          {/* ── SETUP ── */}
          {step === 'setup' && (
            <motion.div key="setup" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
              <div dir="ltr" className="flex items-center gap-2 mb-5 p-1 rounded-2xl w-fit mx-auto"
                style={{ background: 'var(--bg-2)', border: '1px solid rgba(var(--fg-rgb),0.10)' }}>
                {([['asset', t('sh_source_asset'), <Film key="f" className="h-4 w-4" />],
                   ['youtube', t('sh_source_youtube'), <Youtube key="y" className="h-4 w-4" />]] as const).map(([mode, label, icon]) => (
                  <button key={mode} onClick={() => { setSourceMode(mode as SourceMode); setError('') }}
                    className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-medium transition-all"
                    style={{
                      background: sourceMode === mode ? 'rgba(var(--accent-rgb),0.12)' : 'transparent',
                      color: sourceMode === mode ? '#fff' : 'rgba(var(--fg-rgb),0.5)',
                    }}>
                    {icon}{label}
                  </button>
                ))}
              </div>

              {sourceMode === 'asset' ? (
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
                      <Film className="h-10 w-10 mb-3" style={{ color: 'var(--accent)' }} />
                      <p className="text-[var(--text-primary)] font-medium">{fileName}</p>
                      <p className="text-xs mt-1" style={{ color: 'rgba(var(--fg-rgb),0.4)' }}>{t('sh_browse')}</p>
                    </>
                  ) : (
                    <>
                      <UploadCloud className="h-10 w-10 mb-3" style={{ color: 'rgba(var(--fg-rgb),0.4)' }} />
                      <p className="text-[var(--text-primary)] font-medium">{t('sh_drop')}</p>
                      <p className="text-xs mt-1" style={{ color: 'rgba(var(--fg-rgb),0.4)' }}>{t('sh_browse')}</p>
                    </>
                  )}
                  <input ref={fileInputRef} type="file" accept="video/*" hidden
                    onChange={(e) => pickFile(e.target.files?.[0])} />
                </div>
              ) : (
                <div dir="ltr" className="flex items-center gap-3 rounded-2xl px-4 py-4"
                  style={{ border: '1px solid rgba(var(--fg-rgb),0.12)', background: 'rgba(var(--fg-rgb),0.02)' }}>
                  <Youtube className="h-5 w-5 shrink-0" style={{ color: '#ff4d4d' }} />
                  <input value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)}
                    placeholder={t('sh_youtube_ph')} className="flex-1 bg-transparent outline-none text-[var(--text-primary)] text-sm"
                    style={{ color: 'var(--text-primary)' }} />
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                <Field label={t('sh_num_clips')}>
                  <select value={numClips} onChange={(e) => setNumClips(Number(e.target.value))} style={selectStyle}>
                    {[1, 2, 3, 4, 5, 6, 8, 10].map(n => <option key={n} value={n} style={{ background: 'var(--bg-2)' }}>{n}</option>)}
                  </select>
                </Field>
                <Field label={t('sh_aspect')}>
                  <select value={aspect} onChange={(e) => setAspect(e.target.value)} style={selectStyle}>
                    {ASPECTS.map(o => <option key={o.value} value={o.value} style={{ background: 'var(--bg-2)' }}>{o.label}</option>)}
                  </select>
                </Field>
                <Field label={t('sh_lang')}>
                  <select value={language} onChange={(e) => setLanguage(e.target.value)} style={selectStyle}>
                    {LANGS(t('sh_auto')).map(o => <option key={o.value} value={o.value} style={{ background: 'var(--bg-2)' }}>{o.label}</option>)}
                  </select>
                </Field>
              </div>

              {error && (
                <div className="flex items-center gap-2 mt-5 text-sm rounded-xl px-4 py-3"
                  style={{ background: 'rgba(255,60,60,0.08)', border: '1px solid rgba(255,60,60,0.25)', color: '#ff8a8a' }}>
                  <AlertCircle className="h-4 w-4 shrink-0" /> {error}
                </div>
              )}

              <button onClick={start}
                className="w-full mt-6 flex items-center justify-center gap-2 rounded-xl py-3.5 font-semibold transition-all"
                style={{ background: canStart ? 'linear-gradient(90deg, var(--accent-hover), var(--accent))' : 'rgba(var(--fg-rgb),0.06)',
                         color: canStart ? 'var(--primary-foreground)' : 'rgba(var(--fg-rgb),0.4)',
                         boxShadow: canStart ? '0 0 24px rgba(var(--accent-rgb),0.25)' : 'none' }}>
                <Scissors className="h-4 w-4" /> {t('sh_start')}
              </button>

              <JobList jobs={jobs} t={t} onOpen={openJob} onDelete={deleteJob} />
            </motion.div>
          )}

          {/* ── LIVE (progressive) ── */}
          {step === 'live' && activeJob && (
            <motion.div key="live" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <LiveHeader job={activeJob} t={t} onReset={reset} />

              {activeJob.status === 'failed' && (activeJob.clips?.length ?? 0) === 0 ? (
                <div className="flex flex-col items-center gap-3 text-center py-16">
                  <AlertCircle className="h-8 w-8" style={{ color: '#ff8a8a' }} />
                  <p className="text-sm max-w-md" style={{ color: '#ff8a8a' }}>{error || activeJob.error_message || t('sh_failed')}</p>
                  <button onClick={reset} className="mt-2 flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium"
                    style={{ background: 'linear-gradient(90deg, var(--accent-hover), var(--accent))', color: 'var(--primary-foreground)' }}>
                    <Plus className="h-4 w-4" /> {t('sh_new')}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-5">
                  {Array.from({
                    length: activeJob.status === 'completed'
                      ? Math.max(activeJob.clips.length, 1)
                      : (activeJob.num_clips || activeJob.clips.length || 1),
                  }).map((_, i) => {
                    const clip = activeJob.clips?.[i]
                    return clip && clip.output_url
                      ? <ClipCard key={clip.id} clip={clip} aspect={activeJob.aspect_ratio} t={t} />
                      : clip && clip.error_message
                        ? <FailedCard key={clip.id ?? `e${i}`} aspect={activeJob.aspect_ratio} t={t} />
                        : <SkeletonCard key={`s${i}`} index={i} aspect={activeJob.aspect_ratio}
                            stage={activeJob.stage} done={activeJob.status === 'completed'} t={t} />
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}

/* ── Live header: stage + ready count ───────────────────────────────────── */
function LiveHeader({ job, t, onReset }: {
  job: ShortsJob; t: (k: DictKey, v?: Record<string, string | number>) => string; onReset: () => void
}) {
  const total = job.num_clips || job.clips.length || 1
  const done = (job.clips ?? []).filter(c => c.output_url).length
  const working = job.status === 'processing' || job.status === 'pending'
  const stageKey = STAGE_KEY[job.stage] ?? 'sh_stage_preparing'
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        {working && <Loader2 className="h-5 w-5 animate-spin shrink-0" style={{ color: 'var(--accent)' }} />}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
            {working ? t(stageKey) : t('sh_clips')}
            {job.content_type && !working && <span style={{ color: 'rgba(var(--fg-rgb),0.35)' }}> · {job.content_type}</span>}
          </p>
          <p className="text-xs" style={{ color: 'rgba(var(--accent-rgb),0.75)' }}>{t('sh_ready_count', { done, total })}</p>
        </div>
      </div>
      <button onClick={onReset}
        className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium shrink-0"
        style={{ background: 'linear-gradient(90deg, var(--accent-hover), var(--accent))', color: 'var(--primary-foreground)' }}>
        <Plus className="h-4 w-4" /> {t('sh_new')}
      </button>
    </div>
  )
}

/* ── Skeleton (clip not ready yet) ──────────────────────────────────────── */
function SkeletonCard({ index, aspect, stage, done, t }: {
  index: number; aspect: string; stage: string; done: boolean
  t: (k: DictKey) => string
}) {
  const label = done ? t('sh_clip_pending') : (STAGE_KEY[stage] ? t(STAGE_KEY[stage]) : t('sh_clip_pending'))
  return (
    <div className="rounded-2xl overflow-hidden flex flex-col"
      style={{ border: '1px solid rgba(var(--fg-rgb),0.08)', background: 'rgba(var(--fg-rgb),0.015)' }}>
      <div className="relative flex items-center justify-center" style={{ aspectRatio: aspectCss(aspect) }}>
        <motion.div className="absolute inset-0"
          style={{ background: 'linear-gradient(110deg, rgba(var(--fg-rgb),0.02) 30%, rgba(var(--accent-rgb),0.06) 50%, rgba(var(--fg-rgb),0.02) 70%)', backgroundSize: '200% 100%' }}
          animate={{ backgroundPosition: ['200% 0', '-200% 0'] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }} />
        <div className="relative flex flex-col items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'rgba(var(--accent-rgb),0.7)' }} />
          <span className="text-[11px] font-medium" style={{ color: 'rgba(var(--fg-rgb),0.4)' }}>{label}</span>
        </div>
        <div className="absolute top-2 left-2 rounded-full px-2 py-1 text-xs font-semibold"
          style={{ background: 'var(--bg-4)', color: 'var(--text-secondary)' }}>#{index + 1}</div>
      </div>
      <div className="p-4 flex flex-col gap-2">
        <div className="h-3 rounded" style={{ width: '70%', background: 'rgba(var(--fg-rgb),0.07)' }} />
        <div className="h-2.5 rounded" style={{ width: '90%', background: 'rgba(var(--fg-rgb),0.05)' }} />
      </div>
    </div>
  )
}

function FailedCard({ aspect, t }: { aspect: string; t: (k: DictKey) => string }) {
  return (
    <div className="rounded-2xl overflow-hidden flex flex-col"
      style={{ border: '1px solid rgba(255,60,60,0.2)', background: 'rgba(255,60,60,0.03)' }}>
      <div className="flex flex-col items-center justify-center gap-2 px-4" style={{ aspectRatio: aspectCss(aspect) }}>
        <AlertCircle className="h-6 w-6" style={{ color: '#ff8a8a' }} />
        <p className="text-xs text-center" style={{ color: '#ff8a8a' }}>{t('sh_clip_failed')}</p>
      </div>
    </div>
  )
}

/* ── Clip card ──────────────────────────────────────────────────────────── */
function ClipCard({ clip, aspect, t }: {
  clip: Clip; aspect: string; t: (k: DictKey) => string
}) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25 }}
      className="rounded-2xl overflow-hidden flex flex-col"
      style={{ border: '1px solid rgba(var(--fg-rgb),0.10)', background: 'var(--bg-3)' }}>
      <div className="relative bg-black" style={{ aspectRatio: aspectCss(aspect) }}>
        <video src={clip.output_url!} controls className="w-full h-full object-contain bg-black" />
        <div className="absolute top-2 left-2 flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold"
          style={{ background: 'rgba(0,0,0,0.6)', color: '#ffce6b', backdropFilter: 'blur(4px)' }}>
          <Flame className="h-3 w-3" /> {clip.score}
        </div>
      </div>
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-[var(--text-primary)] leading-snug">{clip.title}</p>
          <span className="font-mono text-[11px] shrink-0 pt-0.5" style={{ color: 'rgba(var(--accent-rgb),0.7)' }}>
            {fmt(clip.start_time)}–{fmt(clip.end_time)}
          </span>
        </div>
        {clip.hook_sentence && (
          <p className="flex items-start gap-1.5 text-xs" style={{ color: 'rgba(var(--fg-rgb),0.6)' }}>
            <Quote className="h-3 w-3 mt-0.5 shrink-0" style={{ color: 'rgba(var(--accent-rgb),0.6)' }} />
            <span className="italic">{clip.hook_sentence}</span>
          </p>
        )}
        {clip.virality_reason && (
          <p className="text-xs" style={{ color: 'rgba(var(--fg-rgb),0.4)' }}>{clip.virality_reason}</p>
        )}
        <a href={clip.output_url!} download
          className="mt-auto flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-medium"
          style={{ background: 'rgba(var(--accent-rgb),0.12)', border: '1px solid rgba(var(--accent-rgb),0.35)', color: 'var(--accent)' }}>
          <Download className="h-4 w-4" /> {t('sh_download')}
        </a>
      </div>
    </motion.div>
  )
}

/* ── Job history list ───────────────────────────────────────────────────── */
function JobList({ jobs, t, onOpen, onDelete }: {
  jobs: ShortsJob[]; t: (k: DictKey) => string; onOpen: (j: ShortsJob) => void; onDelete: (id: number) => void
}) {
  return (
    <div className="mt-12">
      <h3 className="text-sm font-semibold mb-3" style={{ color: 'rgba(var(--fg-rgb),0.7)' }}>{t('sh_jobs')}</h3>
      {jobs.length === 0 ? (
        <p className="text-sm py-6 text-center" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>{t('sh_empty')}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {jobs.map(job => (
            <div key={job.id}
              onClick={() => onOpen(job)}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-all ${job.status === 'completed' ? 'cursor-pointer hover:bg-[rgba(var(--fg-rgb),0.05)]' : ''}`}
              style={{ background: 'rgba(var(--fg-rgb),0.025)', border: '1px solid rgba(var(--fg-rgb),0.07)' }}>
              <Scissors className="h-4 w-4 shrink-0" style={{ color: 'rgba(var(--accent-rgb),0.7)' }} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[var(--text-primary)] truncate">{job.title}</p>
                <p className="text-xs" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>
                  {job.source_type === 'youtube' ? 'YouTube' : t('sh_source_asset')} · {job.num_clips} · {job.aspect_ratio}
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

function StatusBadge({ status, t }: { status: ShortsJob['status']; t: (k: DictKey) => string }) {
  const map: Record<ShortsJob['status'], { label: string; color: string; bg: string }> = {
    pending:    { label: '…',                color: '#ffd27a', bg: 'rgba(255,180,0,0.12)' },
    processing: { label: t('sh_processing'), color: '#7ad0ff', bg: 'rgba(var(--accent-rgb),0.12)' },
    completed:  { label: '✓',                color: '#7affb0', bg: 'rgba(0,255,140,0.10)' },
    failed:     { label: '✕',                color: '#ff8a8a', bg: 'rgba(255,60,60,0.12)' },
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
