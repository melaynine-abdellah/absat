'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LogOut, User, LayoutGrid, Loader2, AlertCircle, Download,
  Mic, UploadCloud, Music, Trash2, Plus, Type, AudioWaveform,
} from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { voiceCloneApi, mediaApi } from '@/lib/api'
import { clearAuth } from '@/lib/auth'
import { useTranslation, Lang } from '@/lib/i18n'
import ToolNav from '@/components/layout/ToolNav'

const BeamFallback = () => (
  <div style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'center', overflow: 'hidden' }}>
    <div style={{ position: 'absolute', top: 0, width: 2, height: '55%', background: 'linear-gradient(to bottom, rgba(var(--accent-rgb),0.85) 0%, rgba(var(--accent-rgb),0) 100%)', boxShadow: '0 0 12px 3px rgba(var(--accent-rgb),0.35), 0 0 40px 8px rgba(var(--accent-rgb),0.12)' }} />
  </div>
)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const LaserFlow = dynamic<any>(() => import('@/components/LaserFlow.jsx').then((m) => ({ default: m.LaserFlow })), { ssr: false, loading: BeamFallback })
const DotField = dynamic<Record<string, unknown>>(() => import('@/components/DotField.jsx'), { ssr: false })

interface VCJob {
  id: number
  title: string
  mode: 'tts' | 'convert'
  provider: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  output_url: string | null
  error_message: string
  created_at: string
}
type Step = 'setup' | 'processing' | 'result'

const LANGS = [
  { value: 'ar', label: 'العربية' },
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'Français' },
]

function NavPill({ label, icon, active, onClick }: { label: string; icon: React.ReactNode; active?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2 px-5 py-2 rounded-full border text-sm font-light tracking-wide transition-all"
      style={{ borderColor: active ? 'rgba(var(--accent-rgb),0.55)' : 'rgba(var(--fg-rgb),0.10)', background: active ? 'rgba(var(--accent-rgb),0.10)' : 'rgba(0,0,0,0.25)', color: active ? '#fff' : 'rgba(var(--fg-rgb),0.55)' }}>
      {icon}{label}
    </button>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-xs font-medium tracking-wide" style={{ color: 'rgba(var(--fg-rgb),0.45)' }}>{label}</span>
      {children}
    </label>
  )
}
const selectStyle: React.CSSProperties = { background: 'var(--bg-3)', border: '1px solid rgba(var(--fg-rgb),0.12)', color: 'var(--text-primary)', borderRadius: 12, padding: '10px 14px', fontSize: 14, outline: 'none', appearance: 'none' }

/* ── Drop zone ──────────────────────────────────────────────────────────── */
function DropZone({ label, browse, file, onPick }: { label: string; browse: string; file: File | null; onPick: (f: File | undefined) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div onClick={() => ref.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onPick(e.dataTransfer.files?.[0]) }}
      className="cursor-pointer rounded-2xl flex flex-col items-center justify-center text-center py-9 px-6 transition-all"
      style={{ border: `1.5px dashed ${over ? 'rgba(var(--accent-rgb),0.7)' : file ? 'rgba(var(--accent-rgb),0.4)' : 'rgba(var(--fg-rgb),0.15)'}`, background: over ? 'rgba(var(--accent-rgb),0.06)' : 'rgba(var(--fg-rgb),0.02)' }}>
      {file ? <Music className="h-8 w-8 mb-2" style={{ color: 'var(--accent)' }} /> : <UploadCloud className="h-8 w-8 mb-2" style={{ color: 'rgba(var(--fg-rgb),0.4)' }} />}
      <p className="text-[var(--text-primary)] text-sm font-medium">{file ? file.name : label}</p>
      <p className="text-xs mt-1" style={{ color: 'rgba(var(--fg-rgb),0.4)' }}>{browse}</p>
      <input ref={ref} type="file" accept="audio/*,video/*" hidden onChange={(e) => onPick(e.target.files?.[0])} />
    </div>
  )
}

export default function VoiceClonePage() {
  const router = useRouter()
  const { t, lang, setLang } = useTranslation()

  const [step,       setStep]       = useState<Step>('setup')
  const [mode,       setMode]       = useState<'tts' | 'convert'>('tts')
  const [refFile,    setRefFile]    = useState<File | null>(null)
  const [srcFile,    setSrcFile]    = useState<File | null>(null)
  const [text,       setText]       = useState('')
  const [language,   setLanguage]   = useState('ar')
  const [provider,   setProvider]   = useState('xtts')
  const [providers,  setProviders]  = useState<Record<string, boolean>>({})
  const [error,      setError]      = useState('')
  const [progress,   setProgress]   = useState(0)
  const [activeJob,  setActiveJob]  = useState<VCJob | null>(null)
  const [jobs,       setJobs]       = useState<VCJob[]>([])

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const progRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const stopPolling = useCallback(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null }
    if (progRef.current) { clearInterval(progRef.current); progRef.current = null }
  }, [])
  useEffect(() => () => stopPolling(), [stopPolling])

  useEffect(() => {
    voiceCloneApi.providers().then(r => {
      setProviders(r.data)
      // Prefer a configured provider: free local XTTS → ElevenLabs → RVC.
      if (r.data.xtts) setProvider('xtts')
      else if (r.data.elevenlabs) setProvider('elevenlabs')
      else if (r.data.local) setProvider('local')
    }).catch(() => {})
    refreshJobs()
  }, [])

  async function refreshJobs() {
    try { const { data } = await voiceCloneApi.list(); setJobs(Array.isArray(data) ? data : data.results ?? []) } catch {}
  }

  const anyProvider = providers.xtts || providers.elevenlabs || providers.local

  function fakeProgressTo(target: number) {
    if (progRef.current) clearInterval(progRef.current)
    progRef.current = setInterval(() => setProgress(p => p >= target ? p : Math.min(p + 1, target)), 350)
  }

  async function start() {
    setError('')
    if (!refFile) { setError(t('vc_reference')); return }
    if (mode === 'tts' && !text.trim()) { setError(t('vc_text')); return }
    if (mode === 'convert' && !srcFile) { setError(t('vc_source')); return }
    setProgress(5); setStep('processing'); stopPolling()
    try {
      fakeProgressTo(30)
      const refFd = new FormData(); refFd.append('file', refFile); refFd.append('title', refFile.name)
      const refRes = await mediaApi.upload(refFd)
      const payload: Record<string, unknown> = { mode, provider, reference_asset: refRes.data.id, language }
      if (mode === 'tts') payload.text = text
      else {
        const srcFd = new FormData(); srcFd.append('file', srcFile!); srcFd.append('title', srcFile!.name)
        const srcRes = await mediaApi.upload(srcFd)
        payload.source_asset = srcRes.data.id
      }
      setProgress(50); fakeProgressTo(70)
      const jobRes = await voiceCloneApi.create(payload)
      setProgress(72)
      pollUntilDone(jobRes.data.id)
    } catch (err: unknown) {
      stopPolling()
      const d = (err as { response?: { data?: Record<string, unknown> } })?.response?.data
      setError(extractErr(d) ?? 'Upload failed.'); setStep('setup')
    }
  }

  function pollUntilDone(id: number) {
    fakeProgressTo(92)
    pollRef.current = setInterval(async () => {
      try {
        const { data } = await voiceCloneApi.get(id)
        if (data.status === 'completed') { stopPolling(); setProgress(100); setActiveJob(data); refreshJobs(); setTimeout(() => setStep('result'), 500) }
        else if (data.status === 'failed') { stopPolling(); setError(data.error_message || t('vc_failed')); setStep('setup') }
      } catch {}
    }, 3000)
  }

  async function deleteJob(id: number) {
    try { await voiceCloneApi.remove(id) } catch {}
    setJobs(prev => prev.filter(j => j.id !== id))
    if (activeJob?.id === id) reset()
  }
  function openJob(job: VCJob) { if (job.status === 'completed') { setActiveJob(job); setStep('result') } }
  function reset() { stopPolling(); setStep('setup'); setProgress(0); setActiveJob(null); setError(''); setRefFile(null); setSrcFile(null); setText('') }
  function logout() { clearAuth(); router.push('/login') }

  return (
    <div className="relative min-h-screen overflow-x-hidden rail-offset" style={{ background: 'linear-gradient(180deg, var(--bg-0) 0%, var(--bg-1) 60%, var(--bg-0) 100%)' }}>
      <div className="pointer-events-none absolute inset-0 z-0" style={{ opacity: 0.55 }}>
        <DotField dotRadius={2} dotSpacing={24} gradientFrom="rgba(var(--accent-rgb),0.1)" gradientTo="rgba(0,80,200,0.5)" bulgeOnly bulgeStrength={90} cursorRadius={260} glowColor="rgba(var(--accent-rgb),0.1)" glowRadius={120} waveAmplitude={2} />
      </div>
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-0" style={{ height: '60vh', maskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)' }}>
        <LaserFlow color="var(--accent)" flowSpeed={1} verticalSizing={1} horizontalSizing={0.2} fogIntensity={0} fogScale={0} wispIntensity={2} wispDensity={2} decay={2} falloffStart={0.5} horizontalBeamOffset={-0.01} verticalBeamOffset={-0.08} flowStrength={0.25} />
      </div>

      <ToolNav />

      <main className="relative z-10 mx-auto w-full max-w-3xl px-6 pb-24">
        <div className="text-center mb-8 mt-4">
          <div className="inline-flex items-center justify-center mb-4 h-14 w-14 rounded-2xl" style={{ background: 'rgba(var(--accent-rgb),0.10)', border: '1px solid rgba(var(--accent-rgb),0.30)' }}>
            <Mic className="h-7 w-7" style={{ color: 'var(--accent)' }} />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-[var(--text-primary)]">{t('vc_title')}</h1>
          <p className="mt-2 text-sm" style={{ color: 'rgba(var(--fg-rgb),0.5)' }}>{t('vc_subtitle')}</p>
        </div>

        <AnimatePresence mode="wait">
          {step === 'setup' && (
            <motion.div key="setup" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}>
              {!anyProvider && (
                <div className="flex items-start gap-2 mb-5 text-sm rounded-xl px-4 py-3" style={{ background: 'rgba(255,180,0,0.08)', border: '1px solid rgba(255,180,0,0.25)', color: '#ffd27a' }}>
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /> {t('vc_provider_unconfigured')}
                </div>
              )}

              {/* Mode toggle */}
              <div className="flex gap-2 mb-6 p-1 rounded-2xl" style={{ background: 'rgba(var(--fg-rgb),0.04)', border: '1px solid rgba(var(--fg-rgb),0.08)' }}>
                {([['tts', Type, t('vc_mode_tts')], ['convert', AudioWaveform, t('vc_mode_convert')]] as const).map(([m, Icon, label]) => (
                  <button key={m} onClick={() => setMode(m)} className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-all"
                    style={{ background: mode === m ? 'rgba(var(--accent-rgb),0.15)' : 'transparent', color: mode === m ? '#fff' : 'rgba(var(--fg-rgb),0.5)' }}>
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>

              {/* Reference */}
              <div className="mb-4">
                <p className="text-xs font-medium tracking-wide mb-2" style={{ color: 'rgba(var(--fg-rgb),0.45)' }}>{t('vc_reference')}</p>
                <DropZone label={t('vc_drop_ref')} browse={t('vc_browse')} file={refFile} onPick={(f) => f && setRefFile(f)} />
              </div>

              {/* TTS text OR convert source */}
              {mode === 'tts' ? (
                <div className="mb-4">
                  <Field label={t('vc_text')}>
                    <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t('vc_text_ph')} rows={4}
                      style={{ ...selectStyle, resize: 'vertical', lineHeight: 1.6 }} />
                  </Field>
                </div>
              ) : (
                <div className="mb-4">
                  <p className="text-xs font-medium tracking-wide mb-2" style={{ color: 'rgba(var(--fg-rgb),0.45)' }}>{t('vc_source')}</p>
                  <DropZone label={t('vc_drop_src')} browse={t('vc_browse')} file={srcFile} onPick={(f) => f && setSrcFile(f)} />
                </div>
              )}

              {/* Lang + provider */}
              <div className="grid grid-cols-2 gap-4">
                {mode === 'tts' && (
                  <Field label={t('vc_lang')}>
                    <select value={language} onChange={(e) => setLanguage(e.target.value)} style={selectStyle}>
                      {LANGS.map(o => <option key={o.value} value={o.value} style={{ background: 'var(--bg-2)' }}>{o.label}</option>)}
                    </select>
                  </Field>
                )}
                <Field label={t('vc_provider')}>
                  <select value={provider} onChange={(e) => setProvider(e.target.value)} style={selectStyle}>
                    <option value="xtts" style={{ background: 'var(--bg-2)' }}>XTTS-v2 (مجاني) {providers.xtts ? '✓' : '—'}</option>
                    <option value="elevenlabs" style={{ background: 'var(--bg-2)' }}>ElevenLabs {providers.elevenlabs ? '✓' : '—'}</option>
                    <option value="local" style={{ background: 'var(--bg-2)' }}>Local RVC {providers.local ? '✓' : '—'}</option>
                  </select>
                </Field>
              </div>

              {error && (
                <div className="flex items-center gap-2 mt-5 text-sm rounded-xl px-4 py-3" style={{ background: 'rgba(255,60,60,0.08)', border: '1px solid rgba(255,60,60,0.25)', color: '#ff8a8a' }}>
                  <AlertCircle className="h-4 w-4 shrink-0" /> {error}
                </div>
              )}

              <button onClick={start} className="w-full mt-6 flex items-center justify-center gap-2 rounded-xl py-3.5 font-semibold transition-all"
                style={{ background: 'linear-gradient(90deg, var(--accent-hover), var(--accent))', color: 'var(--primary-foreground)', boxShadow: '0 0 24px rgba(var(--accent-rgb),0.25)' }}>
                <Mic className="h-4 w-4" /> {t('vc_start')}
              </button>

              <JobList jobs={jobs} t={t} onOpen={openJob} onDelete={deleteJob} />
            </motion.div>
          )}

          {step === 'processing' && (
            <motion.div key="proc" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center text-center py-20">
              <Loader2 className="h-10 w-10 animate-spin mb-5" style={{ color: 'var(--accent)' }} />
              <p className="text-[var(--text-primary)] font-medium text-lg">{t('vc_processing')}</p>
              <p className="text-sm mt-2 max-w-md" style={{ color: 'rgba(var(--fg-rgb),0.45)' }}>{t('vc_processing_hint')}</p>
              <div className="w-full max-w-md mt-8 h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(var(--fg-rgb),0.08)' }}>
                <motion.div className="h-full" style={{ background: 'linear-gradient(90deg, var(--accent-hover), var(--accent))' }} animate={{ width: `${progress}%` }} transition={{ ease: 'easeOut' }} />
              </div>
              <p className="text-xs mt-2" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>{progress}%</p>
            </motion.div>
          )}

          {step === 'result' && activeJob && (
            <motion.div key="res" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="rounded-2xl p-8 flex flex-col items-center gap-5" style={{ border: '1px solid rgba(var(--fg-rgb),0.10)', background: 'var(--bg-3)' }}>
                <div className="h-16 w-16 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(var(--accent-rgb),0.10)', border: '1px solid rgba(var(--accent-rgb),0.30)' }}>
                  <Music className="h-8 w-8" style={{ color: 'var(--accent)' }} />
                </div>
                {activeJob.output_url && <audio src={activeJob.output_url} controls className="w-full" />}
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-5">
                {activeJob.output_url && (
                  <a href={activeJob.output_url} download className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium" style={{ background: 'rgba(var(--accent-rgb),0.12)', border: '1px solid rgba(var(--accent-rgb),0.35)', color: 'var(--accent)' }}>
                    <Download className="h-4 w-4" /> {t('vc_download')}
                  </a>
                )}
                <button onClick={reset} className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium ml-auto" style={{ background: 'linear-gradient(90deg, var(--accent-hover), var(--accent))', color: 'var(--primary-foreground)' }}>
                  <Plus className="h-4 w-4" /> {t('vc_new')}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}

function extractErr(d?: Record<string, unknown>): string | undefined {
  if (!d) return undefined
  if (typeof d.detail === 'string') return d.detail
  for (const v of Object.values(d)) {
    if (typeof v === 'string') return v
    if (Array.isArray(v) && typeof v[0] === 'string') return v[0]
  }
  return undefined
}

function JobList({ jobs, t, onOpen, onDelete }: { jobs: VCJob[]; t: (k: any) => string; onOpen: (j: VCJob) => void; onDelete: (id: number) => void }) { // eslint-disable-line @typescript-eslint/no-explicit-any
  return (
    <div className="mt-12">
      <h3 className="text-sm font-semibold mb-3" style={{ color: 'rgba(var(--fg-rgb),0.7)' }}>{t('vc_jobs')}</h3>
      {jobs.length === 0 ? (
        <p className="text-sm py-6 text-center" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>{t('vc_empty')}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {jobs.map(job => (
            <div key={job.id} onClick={() => onOpen(job)}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-all ${job.status === 'completed' ? 'cursor-pointer hover:bg-[rgba(var(--fg-rgb),0.05)]' : ''}`}
              style={{ background: 'rgba(var(--fg-rgb),0.025)', border: '1px solid rgba(var(--fg-rgb),0.07)' }}>
              <Mic className="h-4 w-4 shrink-0" style={{ color: 'rgba(var(--accent-rgb),0.7)' }} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[var(--text-primary)] truncate">{job.title}</p>
                <p className="text-xs" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>{job.mode} · {job.provider}</p>
              </div>
              <StatusBadge status={job.status} />
              <button onClick={(e) => { e.stopPropagation(); onDelete(job.id) }} className="p-1.5 rounded-lg transition-colors hover:bg-[rgba(var(--fg-rgb),0.10)]" style={{ color: 'rgba(var(--fg-rgb),0.35)' }}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function StatusBadge({ status }: { status: VCJob['status'] }) {
  const map: Record<VCJob['status'], { label: string; color: string; bg: string }> = {
    pending:    { label: '…', color: '#ffd27a', bg: 'rgba(255,180,0,0.12)' },
    processing: { label: '', color: '#7ad0ff', bg: 'rgba(var(--accent-rgb),0.12)' },
    completed:  { label: '✓', color: '#7affb0', bg: 'rgba(0,255,140,0.10)' },
    failed:     { label: '✕', color: '#ff8a8a', bg: 'rgba(255,60,60,0.12)' },
  }
  const s = map[status]
  return (
    <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap" style={{ color: s.color, background: s.bg }}>
      {status === 'processing' && <Loader2 className="h-3 w-3 animate-spin" />}{s.label}
    </span>
  )
}
