'use client'

import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Video, Upload, Play, Pause, SkipBack, SkipForward,
  Scissors, Type, Image as ImageIcon, Music, Download,
  CheckCircle2, ChevronRight, Loader2, RotateCcw,
  Sliders, Plus, Trash2, Volume2, Eye,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { Button } from '@/components/ui/button'
import { UploadZone } from '@/components/shared/UploadZone'
import { videoApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'

type Step = 'upload' | 'edit' | 'preview'

interface TextOverlay { id: string; text: string; position: 'top' | 'center' | 'bottom'; color: string }
interface AudioTrack  { id: string; name: string; volume: number }

const DEMO_OVERLAYS: TextOverlay[] = [
  { id: '1', text: 'عنوان الخبر العاجل', position: 'top',    color: 'var(--accent)' },
  { id: '2', text: 'تقرير إخباري',         position: 'bottom', color: '#F0F0F4' },
]

const DEMO_AUDIO: AudioTrack[] = [
  { id: '1', name: 'Background Music', volume: 30 },
]

export default function VideoPage() {
  const { t } = useTranslation()
  const [step,        setStep]        = useState<Step>('upload')
  const [videoFile,   setVideoFile]   = useState<File | null>(null)
  const [videoUrl,    setVideoUrl]    = useState<string | null>(null)
  const [playing,     setPlaying]     = useState(false)
  const [uploading,   setUploading]   = useState(false)
  const [progress,    setProgress]    = useState(0)
  const [trimStart,   setTrimStart]   = useState(0)
  const [trimEnd,     setTrimEnd]     = useState(100)
  const [overlays,    setOverlays]    = useState<TextOverlay[]>(DEMO_OVERLAYS)
  const [audioTracks, setAudioTracks] = useState<AudioTrack[]>(DEMO_AUDIO)
  const [activeTab,   setActiveTab]   = useState<'trim' | 'text' | 'logo' | 'audio'>('trim')
  const [exporting,   setExporting]   = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  async function handleUpload(files: File[]) {
    const file = files[0]
    if (!file) return
    setVideoFile(file)
    setVideoUrl(URL.createObjectURL(file))
    setUploading(true)
    setProgress(0)
    intervalRef.current = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) { clearInterval(intervalRef.current!); return 100 }
        return p + 12
      })
    }, 200)
    setTimeout(() => {
      clearInterval(intervalRef.current!)
      setProgress(100)
      setUploading(false)
      setStep('edit')
    }, 1800)
  }

  function togglePlay() {
    if (!videoRef.current) return
    if (playing) { videoRef.current.pause() } else { videoRef.current.play() }
    setPlaying(!playing)
  }

  function addOverlay() {
    setOverlays((prev) => [...prev, { id: Date.now().toString(), text: 'New text overlay', position: 'center', color: '#F0F0F4' }])
  }

  function removeOverlay(id: string) {
    setOverlays((prev) => prev.filter((o) => o.id !== id))
  }

  function updateOverlay(id: string, updates: Partial<TextOverlay>) {
    setOverlays((prev) => prev.map((o) => o.id === id ? { ...o, ...updates } : o))
  }

  async function handleExport() {
    setExporting(true)
    setStep('preview')
    await new Promise((r) => setTimeout(r, 2500))
    setExporting(false)
  }

  return (
    <AppShell>
      <TopBar
        title={t('vid_title')}
        subtitle={t('vid_subtitle')}
        showSearch={false}
        actions={
          step === 'edit' ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => { setStep('upload'); setVideoFile(null); setVideoUrl(null) }}>
                <RotateCcw className="h-3.5 w-3.5" />
                {t('vid_change')}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setStep('preview')}>
                <Eye className="h-3.5 w-3.5" />
                {t('vid_preview')}
              </Button>
              <Button variant="accent" size="sm" onClick={handleExport} loading={exporting}>
                <Download className="h-3.5 w-3.5" />
                {t('export')}
              </Button>
            </>
          ) : step === 'preview' ? (
            <Button variant="ghost" size="sm" onClick={() => setStep('edit')}>
              <Sliders className="h-3.5 w-3.5" />
              {t('vid_back_edit')}
            </Button>
          ) : undefined
        }
      />

      <div className="flex-1 overflow-y-auto scroll-thin">
        <div className="px-6 py-6 max-w-7xl mx-auto">

          {/* Step indicator */}
          <div className="flex items-center gap-2 mb-8">
            {(['upload', 'edit', 'preview'] as Step[]).map((s, i) => {
              const labels = [t('vid_step1'), t('vid_step2'), t('vid_step3')]
              const idx = ['upload', 'edit', 'preview'].indexOf(step)
              return (
                <div key={s} className="flex items-center gap-2">
                  <div className={`flex items-center gap-2 text-xs font-medium ${
                    step === s ? 'text-[var(--accent)]' : idx > i ? 'text-[var(--success)]' : 'text-[var(--text-muted)]'
                  }`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center border text-[10px] font-bold ${
                      step === s ? 'border-[var(--accent)] bg-[var(--accent-dim)] text-[var(--accent)]' :
                      idx > i ? 'border-[var(--success)] bg-[var(--success)]/10 text-[var(--success)]' :
                      'border-[var(--border-default)] text-[var(--text-muted)]'
                    }`}>
                      {idx > i ? <CheckCircle2 className="h-3 w-3" /> : i + 1}
                    </div>
                    <span className="hidden sm:inline">{labels[i]}</span>
                  </div>
                  {i < 2 && <ChevronRight className="h-3.5 w-3.5 text-[var(--border-default)]" />}
                </div>
              )
            })}
          </div>

          <AnimatePresence mode="wait">

            {/* Step 1: Upload */}
            {step === 'upload' && (
              <motion.div key="upload" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}
                className="max-w-2xl mx-auto">
                <div className="surface !rounded-2xl p-6">
                  <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">{t('vid_upload_title')}</h2>
                  <p className="text-xs text-[var(--text-muted)] mb-5">{t('vid_upload_desc')}</p>
                  {uploading ? (
                    <div className="text-center py-8">
                      <Loader2 className="h-8 w-8 text-[var(--accent)] animate-spin mx-auto mb-3" />
                      <p className="text-sm text-[var(--text-secondary)] mb-4">{t('vid_processing')}</p>
                      <div className="w-full bg-[var(--bg-4)] rounded-full h-2">
                        <motion.div className="h-full bg-[var(--accent)] rounded-full" animate={{ width: `${progress}%` }} transition={{ duration: 0.3 }} />
                      </div>
                    </div>
                  ) : (
                    <UploadZone accept="video/*" multiple={false} onChange={handleUpload} label={t('vid_drop')} />
                  )}
                </div>
              </motion.div>
            )}

            {/* Step 2: Edit */}
            {step === 'edit' && (
              <motion.div key="edit" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
                <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">

                  {/* Video player + timeline */}
                  <div className="xl:col-span-3 space-y-4">
                    {/* Player */}
                    <div className="bg-[#000] rounded-2xl overflow-hidden aspect-video relative">
                      {videoUrl ? (
                        <video ref={videoRef} src={videoUrl} className="w-full h-full object-contain"
                          onEnded={() => setPlaying(false)} />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Video className="h-12 w-12 text-[var(--text-muted)]" />
                        </div>
                      )}
                      {/* Overlay preview */}
                      {overlays.map((o) => (
                        <div key={o.id} className={`absolute left-0 right-0 px-4 py-2 text-center pointer-events-none ${
                          o.position === 'top' ? 'top-4' : o.position === 'bottom' ? 'bottom-4' : 'top-1/2 -translate-y-1/2'
                        }`}>
                          <span className="text-lg font-bold drop-shadow-lg" style={{ color: o.color }}>{o.text}</span>
                        </div>
                      ))}
                    </div>

                    {/* Playback controls */}
                    <div className="surface !rounded-xl px-4 py-3 flex items-center gap-3">
                      <button className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
                        <SkipBack className="h-4 w-4" />
                      </button>
                      <button
                        onClick={togglePlay}
                        className="w-8 h-8 rounded-full bg-[var(--accent)] flex items-center justify-center text-[var(--primary-foreground)] hover:bg-[var(--accent-hover)] transition-colors"
                      >
                        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
                      </button>
                      <button className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
                        <SkipForward className="h-4 w-4" />
                      </button>
                      <div className="flex-1 h-1.5 bg-[var(--bg-4)] rounded-full" />
                      <span className="text-xs font-mono text-[var(--text-muted)]">0:00 / 0:00</span>
                    </div>

                    {/* Trim timeline */}
                    <div className="surface !rounded-xl p-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-3">{t('vid_trim_range')}</p>
                      <div className="relative h-8 bg-[var(--bg-4)] rounded-lg overflow-hidden">
                        <div
                          className="absolute top-0 bottom-0 bg-[var(--accent)]/20 border-x-2 border-[var(--accent)]"
                          style={{ left: `${trimStart}%`, right: `${100 - trimEnd}%` }}
                        />
                        {/* Start handle */}
                        <input type="range" min={0} max={trimEnd - 1} value={trimStart}
                          onChange={(e) => setTrimStart(Number(e.target.value))}
                          className="absolute inset-0 w-full opacity-0 cursor-col-resize" />
                      </div>
                      <div className="flex justify-between text-[11px] text-[var(--text-muted)] mt-1.5">
                        <span>{t('vid_start')}: {trimStart}%</span>
                        <span>{t('vid_end_val')}: {trimEnd}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Tools panel */}
                  <div className="xl:col-span-2 space-y-4">
                    {/* Tab bar */}
                    <div className="flex gap-1 surface !rounded-xl p-1">
                      {([
                        { id: 'trim'  as const, icon: Scissors,  label: t('vid_tab_trim')  },
                        { id: 'text'  as const, icon: Type,       label: t('vid_tab_text')  },
                        { id: 'logo'  as const, icon: ImageIcon,  label: t('vid_tab_logo')  },
                        { id: 'audio' as const, icon: Music,      label: t('vid_tab_audio') },
                      ]).map(({ id, icon: Icon, label }) => (
                        <button
                          key={id}
                          onClick={() => setActiveTab(id)}
                          className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-lg transition-colors text-[10px] font-medium ${
                            activeTab === id
                              ? 'bg-[var(--bg-4)] text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                        </button>
                      ))}
                    </div>

                    {/* Tab content */}
                    <div className="surface !rounded-xl p-4 space-y-4 min-h-[300px]">
                      {activeTab === 'trim' && (
                        <div className="space-y-4">
                          <p className="text-xs text-[var(--text-muted)]">{t('vid_trim_hint')}</p>
                          <div className="space-y-3">
                            <div>
                              <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold mb-1.5 block">{t('vid_start')}</label>
                              <input type="range" min={0} max={trimEnd - 1} value={trimStart}
                                onChange={(e) => setTrimStart(Number(e.target.value))}
                                className="w-full accent-[var(--accent)]" />
                            </div>
                            <div>
                              <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold mb-1.5 block">{t('vid_end_val')}</label>
                              <input type="range" min={trimStart + 1} max={100} value={trimEnd}
                                onChange={(e) => setTrimEnd(Number(e.target.value))}
                                className="w-full accent-[var(--accent)]" />
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] bg-[var(--bg-3)] rounded-lg px-3 py-2">
                            <span>{t('vid_duration')}</span>
                            <span className="font-mono text-[var(--accent)]">{trimEnd - trimStart}%</span>
                          </div>
                        </div>
                      )}

                      {activeTab === 'text' && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-medium text-[var(--text-secondary)]">{t('vid_text_overlays')}</p>
                            <Button variant="ghost" size="icon-sm" onClick={addOverlay}>
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                          {overlays.map((o) => (
                            <div key={o.id} className="bg-[var(--bg-3)] border border-[var(--border-subtle)] rounded-xl p-3 space-y-2">
                              <input
                                value={o.text}
                                onChange={(e) => updateOverlay(o.id, { text: e.target.value })}
                                className="w-full bg-[var(--bg-4)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                                dir="rtl"
                              />
                              <div className="flex items-center gap-2">
                                <select
                                  value={o.position}
                                  onChange={(e) => updateOverlay(o.id, { position: e.target.value as TextOverlay['position'] })}
                                  className="flex-1 bg-[var(--bg-4)] border border-[var(--border-subtle)] rounded-lg px-2 py-1 text-[11px] text-[var(--text-secondary)] focus:outline-none"
                                >
                                  <option value="top">Top</option>
                                  <option value="center">Center</option>
                                  <option value="bottom">Bottom</option>
                                </select>
                                <input type="color" value={o.color} onChange={(e) => updateOverlay(o.id, { color: e.target.value })}
                                  className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent" />
                                <button onClick={() => removeOverlay(o.id)} className="text-red-400/60 hover:text-red-400 transition-colors">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {activeTab === 'logo' && (
                        <div className="space-y-3">
                          <p className="text-xs text-[var(--text-muted)] mb-3">{t('vid_logo_desc')}</p>
                          <UploadZone accept="image/*" multiple={false} onChange={() => {}} label={t('vid_logo_drop')} />
                          <div>
                            <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] font-semibold mb-1.5 block">{t('vid_pos')}</label>
                            <div className="grid grid-cols-3 gap-1">
                              {([
                                ['tl', t('vid_pos_tl')], ['tr', t('vid_pos_tr')],
                                ['bl', t('vid_pos_bl')], ['br', t('vid_pos_br')],
                                ['c',  t('vid_pos_c') ],
                              ] as [string, string][]).map(([key, label]) => (
                                <button key={key} className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-[var(--bg-3)] hover:bg-[var(--bg-4)] border border-[var(--border-subtle)] rounded-lg py-1.5 transition-colors">
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {activeTab === 'audio' && (
                        <div className="space-y-3">
                          <p className="text-xs text-[var(--text-muted)]">{t('vid_audio_desc')}</p>
                          <UploadZone accept="audio/*" multiple={false} onChange={() => {}} label={t('vid_audio_drop')} />
                          {audioTracks.map((track) => (
                            <div key={track.id} className="bg-[var(--bg-3)] border border-[var(--border-subtle)] rounded-xl p-3">
                              <div className="flex items-center justify-between mb-2">
                                <p className="text-xs font-medium text-[var(--text-primary)]">{track.name}</p>
                                <button onClick={() => setAudioTracks((prev) => prev.filter((t) => t.id !== track.id))}
                                  className="text-red-400/60 hover:text-red-400">
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                              <div className="flex items-center gap-2">
                                <Volume2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                                <input type="range" min={0} max={100} value={track.volume}
                                  onChange={(e) => setAudioTracks((prev) => prev.map((t) => t.id === track.id ? { ...t, volume: Number(e.target.value) } : t))}
                                  className="flex-1 accent-[var(--accent)]" />
                                <span className="text-[11px] font-mono text-[var(--text-muted)] w-8 text-right">{track.volume}%</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 3: Preview */}
            {step === 'preview' && (
              <motion.div key="preview" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                className="max-w-3xl mx-auto space-y-6">
                <div className="bg-[#000] rounded-2xl overflow-hidden aspect-video relative">
                  {videoUrl ? (
                    <video src={videoUrl} className="w-full h-full object-contain" controls />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Video className="h-12 w-12 text-[var(--text-muted)]" />
                    </div>
                  )}
                  {overlays.map((o) => (
                    <div key={o.id} className={`absolute left-0 right-0 px-4 py-2 text-center pointer-events-none ${
                      o.position === 'top' ? 'top-4' : o.position === 'bottom' ? 'bottom-4' : 'top-1/2 -translate-y-1/2'
                    }`}>
                      <span className="text-xl font-bold drop-shadow-lg" style={{ color: o.color }}>{o.text}</span>
                    </div>
                  ))}
                </div>

                {exporting ? (
                  <div className="surface !rounded-2xl p-6 text-center">
                    <Loader2 className="h-8 w-8 text-[var(--accent)] animate-spin mx-auto mb-3" />
                    <p className="text-sm font-medium text-[var(--text-primary)]">{t('vid_exporting')}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">{t('vid_export_wait')}</p>
                  </div>
                ) : (
                  <div className="surface !rounded-2xl p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">{t('vid_export_set')}</p>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5">{t('vid_export_qual')}</p>
                      </div>
                      <CheckCircle2 className="h-5 w-5 text-[var(--success)]" />
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                      {['MP4 · 1080p', 'MP4 · 720p', 'MOV · 1080p'].map((fmt) => (
                        <button key={fmt} className="px-4 py-2 rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-dim)] text-[var(--accent)] text-xs font-medium">
                          {fmt}
                        </button>
                      ))}
                    </div>
                    <div className="mt-4 flex gap-3">
                      <Button variant="accent" className="flex-1" onClick={handleExport}>
                        <Download className="h-4 w-4" />
                        {t('vid_download')}
                      </Button>
                      <Button variant="default" onClick={() => setStep('edit')}>
                        <Sliders className="h-4 w-4" />
                        {t('vid_back_edit')}
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </AppShell>
  )
}
