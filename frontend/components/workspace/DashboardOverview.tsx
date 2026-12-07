'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeftRight, Mic2, Languages, AudioLines, Scissors, Mic, Radio, Clapperboard, ImageIcon, ArrowUpRight,
} from 'lucide-react'
import { projectsApi, transcriptionApi, dubbingApi, shortsApi } from '@/lib/api'
import { formatRelative } from '@/lib/utils'
import { useTranslation, DictKey } from '@/lib/i18n'
import { getUser } from '@/lib/auth'

type JobStatus = 'pending' | 'processing' | 'completed' | 'failed'
interface Job { kind: 'transcription' | 'dubbing' | 'shorts'; id: number; title: string; status: JobStatus; updated_at?: string; meta?: string; href: string }
interface Project { id: number; title: string; content_type?: string; status?: string; updated_at?: string }

const LANGS = ['ar', 'fr', 'en'] as const
type LangCode = typeof LANGS[number]

const STATUS_COLOR: Record<JobStatus, string> = {
  pending:    'var(--text-muted)',
  processing: 'var(--mint)',
  completed:  'var(--text-secondary)',
  failed:     'var(--danger)',
}

function listOf<T>(res: { data?: unknown } | undefined): T[] {
  const d = res?.data as { results?: T[] } | T[] | undefined
  if (!d) return []
  return Array.isArray(d) ? d : (d.results ?? [])
}

/**
 * The dashboard band at the top of the workspace, after the "Velox" reference:
 * a big language-pair card, a live "in progress" stage, recent activity as a
 * table and a grid of tools. Everything is read from the existing API.
 */
export function DashboardOverview() {
  const { t, lang } = useTranslation()
  const router = useRouter()
  const [jobs, setJobs] = useState<Job[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [loaded, setLoaded] = useState(false)
  const [src, setSrc] = useState<LangCode>('ar')
  const [dst, setDst] = useState<LangCode>('fr')
  const [role, setRole] = useState<string>('editor')

  useEffect(() => { setRole(getUser()?.role ?? 'editor') }, [])

  useEffect(() => {
    const isEditor = (getUser()?.role ?? 'editor') === 'editor'
    Promise.allSettled([
      isEditor ? transcriptionApi.list() : Promise.resolve(undefined),
      isEditor ? dubbingApi.list() : Promise.resolve(undefined),
      isEditor ? shortsApi.list() : Promise.resolve(undefined),
      projectsApi.list(),
    ]).then(([tr, du, sh, pr]) => {
      const val = <T,>(r: PromiseSettledResult<unknown>) => (r.status === 'fulfilled' ? listOf<T>(r.value as { data?: unknown }) : [])
      type Raw = { id: number; title?: string; status: JobStatus; updated_at?: string; source_language?: string; target_language?: string; num_clips?: number; aspect_ratio?: string; language_detected?: string }
      const all: Job[] = [
        ...val<Raw>(tr).map((j) => ({ kind: 'transcription' as const, id: j.id, title: j.title || '—', status: j.status, updated_at: j.updated_at, meta: j.language_detected?.toUpperCase(), href: '/transcription' })),
        ...val<Raw>(du).map((j) => ({ kind: 'dubbing' as const, id: j.id, title: j.title || '—', status: j.status, updated_at: j.updated_at, meta: [j.source_language, j.target_language].filter(Boolean).join(' → ').toUpperCase(), href: '/dubbing' })),
        ...val<Raw>(sh).map((j) => ({ kind: 'shorts' as const, id: j.id, title: j.title || '—', status: j.status, updated_at: j.updated_at, meta: j.num_clips ? `${j.num_clips} · ${j.aspect_ratio ?? ''}` : undefined, href: '/shorts' })),
      ].sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))
      setJobs(all)
      setProjects(val<Project>(pr).sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? '')))
      setLoaded(true)
    })
  }, [])

  const running = jobs.find((j) => j.status === 'processing' || j.status === 'pending')
  const langName = (l: LangCode) => t(`dash_lang_${l}` as DictKey)
  const isEditor = role === 'editor'

  const tools = useMemo(() => ([
    { href: '/video-editor',   icon: Clapperboard, key: 'nav_studio_video' as DictKey, hot: true },
    { href: '/editor',         icon: ImageIcon,    key: 'nav_studio_photo' as DictKey },
    ...(isEditor ? [
      { href: '/transcription',  icon: Mic2,       key: 'nav_transcription' as DictKey },
      { href: '/translation',    icon: Languages,  key: 'nav_translation' as DictKey },
      { href: '/dubbing',        icon: AudioLines, key: 'nav_dubbing' as DictKey },
      { href: '/shorts',         icon: Scissors,   key: 'nav_shorts' as DictKey },
      { href: '/voice-clone',    icon: Mic,        key: 'nav_voice_clone' as DictKey },
      { href: '/live-translate', icon: Radio,      key: 'nav_live' as DictKey },
    ] : []),
  ]), [isEditor])

  function swap() { setSrc(dst); setDst(src) }
  function cycle(which: 'src' | 'dst') {
    const cur = which === 'src' ? src : dst
    const next = LANGS[(LANGS.indexOf(cur) + 1) % LANGS.length]
    if (which === 'src') setSrc(next); else setDst(next)
  }

  const todayCount = jobs.filter((j) => j.updated_at && new Date(j.updated_at).toDateString() === new Date().toDateString()).length

  return (
    <section className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)_300px] mb-8" aria-label="Tableau de bord">
      {/* ── Left column: language pair + recent projects ── */}
      <div className="flex flex-col gap-4 min-w-0">
        {isEditor && (
          <div className="noir-panel p-5 flex flex-col gap-4">
            <div className="flex justify-between noir-label"><span>{t('dash_source')}</span><span>{t('dash_target')}</span></div>
            <div className="flex items-center justify-between" dir="ltr">
              <button onClick={() => cycle('src')} className="text-start">
                <span className="block noir-figure text-[52px]">{src.toUpperCase()}</span>
                <span className="block text-[15px] mt-1.5 text-[var(--text-secondary)]">{langName(src)}</span>
              </button>
              <button onClick={swap} aria-label={t('dash_swap')} className="noir-round"><ArrowLeftRight className="h-4 w-4" aria-hidden="true" /></button>
              <button onClick={() => cycle('dst')} className="text-end">
                <span className="block noir-figure text-[52px]">{dst.toUpperCase()}</span>
                <span className="block text-[15px] mt-1.5 text-[var(--text-secondary)]">{langName(dst)}</span>
              </button>
            </div>
            <div className="flex justify-between pt-3.5 text-[13px]" style={{ borderTop: '1px solid var(--border-subtle)' }}>
              <span><span className="block noir-label">{t('dash_quick_dub')}</span><span className="block text-[15px] mt-1">{langName(src)} → {langName(dst)}</span></span>
            </div>
            <button onClick={() => router.push(`/dubbing?source=${src}&target=${dst}`)}
              className="h-12 rounded-full text-[14px] font-medium" style={{ background: 'var(--pill-bg)', color: 'var(--pill-fg)' }}>
              {t('dash_launch_dub')}
            </button>
          </div>
        )}

        <div className="flex flex-col gap-2.5 min-w-0">
          <div className="flex items-baseline justify-between px-1">
            <h2 className="text-[17px]">{t('dash_recent')}</h2>
            <button onClick={() => router.push('/projects')} className="text-[12px] text-[var(--text-muted)] hover:text-[var(--text-primary)]">{t('dash_see_all')}</button>
          </div>
          {!loaded && [0, 1].map((i) => <div key={i} className="noir-panel h-[112px] skeleton" />)}
          {loaded && projects.length === 0 && <p className="noir-panel px-4 py-5 text-[13px] text-[var(--text-muted)]">{t('dash_no_projects')}</p>}
          {projects.slice(0, isEditor ? 2 : 4).map((p) => (
            <button key={p.id} onClick={() => router.push(`/projects`)} className="noir-panel is-hover p-4 text-start flex flex-col gap-2.5">
              <div className="flex justify-between text-[11px] tracking-[.08em] text-[var(--text-muted)]">
                <span className="font-semibold text-[var(--text-primary)] uppercase">{p.content_type ?? 'projet'}</span>
                <span className="noir-mono">#PRJ-{String(p.id).padStart(4, '0')}</span>
              </div>
              <div className="text-[20px] truncate">{p.title}</div>
              <div className="flex justify-between text-[12px] pt-2" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <span className="text-[var(--text-secondary)]">{p.status ?? ''}</span>
                <span className="text-[var(--text-muted)]">{p.updated_at ? formatRelative(p.updated_at) : ''}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ── Middle column: stage + activity table ── */}
      <div className="flex flex-col gap-4 min-w-0">
        <div className="relative overflow-hidden rounded-[22px] min-h-[260px] flex flex-col justify-end p-6"
          style={{ background: 'linear-gradient(160deg,#1F2C35 0%,#111A1F 50%,#0A0F12 100%)', border: '1px solid var(--panel-border)', color: '#EEF3F1' }}>
          <div aria-hidden="true" className="absolute inset-0" style={{ background: 'radial-gradient(circle at 75% 25%, rgba(255,255,255,.12), transparent 55%)' }} />
          <span className="absolute top-4 start-4 flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px]"
            style={{ background: 'rgba(14,22,19,.7)', border: '1px solid rgba(255,255,255,.1)' }}>
            <span className="noir-dot" style={{ background: running ? 'var(--accent-solid)' : '#5BE3C4' }} />
            {running ? `${t(`dash_job_${running.kind}` as DictKey)} · ${t('dash_in_progress')}` : t('dash_idle_title')}
          </span>
          <div className="relative flex flex-col items-start gap-2 mb-5" dir="rtl" style={{ fontFamily: 'Alakhbar, var(--font-ui)' }}>
            <span className="rounded-md px-3 py-0.5 text-[14px] font-bold" style={{ background: 'var(--accent-solid)', color: 'var(--on-accent)' }}>{running ? 'قيد التنفيذ' : 'أبسط'}</span>
            <span className="text-[26px] sm:text-[30px] font-bold leading-snug max-w-[34ch]">{running ? running.title : 'من الفكرة إلى النشر، في مكان واحد'}</span>
          </div>
          <div className="relative flex items-center gap-4 text-[12px]" dir="ltr">
            <span className="whitespace-nowrap" style={{ color: '#B9C7C2' }}>{running ? running.meta || t(`dash_st_${running.status}` as DictKey) : (lang === 'ar' ? t('dash_idle_desc').slice(0, 38) + '…' : t('dash_open_studio'))}</span>
            <span className="flex-1 h-3.5 relative" style={{ background: 'repeating-linear-gradient(90deg,rgba(255,255,255,.32) 0 1px,transparent 1px 5px)' }}>
              <span className={`absolute inset-y-0 start-0 w-full ${running ? 'animate-pulse' : ''}`} style={{ background: 'repeating-linear-gradient(90deg,var(--accent-solid) 0 1px,transparent 1px 5px)' }} />
            </span>
            <button onClick={() => router.push(running ? running.href : '/video-editor')}
              className="rounded-full px-3.5 py-1.5 whitespace-nowrap" style={{ background: 'rgba(91,227,196,.14)', color: '#5BE3C4' }}>
              {running ? t('dash_open_tool') : t('dash_open_studio')}
            </button>
          </div>
        </div>

        <div className="noir-panel px-5 py-4 flex-1 min-w-0 overflow-x-auto">
          <div className="grid grid-cols-[2.2fr_1fr_1fr_.9fr] min-w-[520px] text-[12px] text-[var(--text-muted)] pb-2.5">
            <span>{t('dash_activity')}</span><span>{t('dash_col_type')}</span><span>{t('dash_col_status')}</span><span className="text-end">{t('dash_col_date')}</span>
          </div>
          {loaded && jobs.length === 0 && <p className="py-6 text-[13px] text-[var(--text-muted)]">{t('dash_no_activity')}</p>}
          {!loaded && [0, 1, 2].map((i) => <div key={i} className="skeleton h-12 my-1.5 rounded-xl" />)}
          {jobs.slice(0, 5).map((j) => {
            const Icon = j.kind === 'dubbing' ? AudioLines : j.kind === 'shorts' ? Scissors : Mic2
            return (
              <button key={`${j.kind}-${j.id}`} onClick={() => router.push(j.href)}
                className="grid grid-cols-[2.2fr_1fr_1fr_.9fr] min-w-[520px] w-full items-center py-2.5 text-start hover:bg-[rgba(var(--fg-rgb),.03)] rounded-xl"
                style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <span className="flex items-center gap-3 min-w-0">
                  <span className="grid place-items-center h-10 w-10 rounded-xl shrink-0" style={{ background: 'rgba(var(--fg-rgb),.06)' }}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                  <span className="min-w-0"><span className="block text-[14px] truncate">{j.title}</span><span className="block text-[11px] text-[var(--text-muted)] noir-mono">{j.meta || `#${j.id}`}</span></span>
                </span>
                <span className="text-[14px]">{t(`dash_job_${j.kind}` as DictKey)}</span>
                <span className="text-[14px] flex items-center gap-2" style={{ color: STATUS_COLOR[j.status] }}><span className="noir-dot" style={{ background: STATUS_COLOR[j.status] }} />{t(`dash_st_${j.status}` as DictKey)}</span>
                <span className="text-[13px] text-end text-[var(--text-muted)]">{j.updated_at ? formatRelative(j.updated_at) : ''}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Right column: tools grid ── */}
      <div className="noir-panel p-5 flex flex-col gap-3 min-w-0">
        <div className="flex items-center justify-between"><h2 className="text-[17px]">{t('dash_tools')}</h2><span className="noir-tag">{t('dash_today')} · {todayCount}</span></div>
        <div aria-hidden="true" className="relative h-[130px] flex items-end justify-center pb-4"
          style={{ borderRadius: '130px 130px 22px 22px', background: 'radial-gradient(ellipse at 50% 30%, #3E8E78 0%, #1C3D34 45%, #0F1D19 80%)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.2)' }}>
          <span className="flex gap-[3px] items-end h-[56px]">
            {[18, 30, 22, 44, 36, 56, 40, 26, 50, 56, 46, 32, 52, 38, 24, 42, 30, 20].map((h, i) => (
              <span key={i} className="w-1 rounded-full" style={{ height: h, background: 'rgba(220,255,240,.75)' }} />
            ))}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {tools.map((tool) => {
            const Icon = tool.icon
            return (
              <button key={tool.href} onClick={() => router.push(tool.href)}
                className="flex items-center gap-2.5 min-h-[48px] px-3 rounded-2xl text-[13px] text-start transition-colors"
                style={tool.hot
                  ? { background: 'var(--accent-solid)', color: 'var(--on-accent)' }
                  : { background: 'rgba(var(--fg-rgb),.05)', border: '1px solid var(--panel-border)' }}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="leading-tight">{t(tool.key)}</span>
              </button>
            )
          })}
        </div>
        <button onClick={() => router.push('/video-editor')}
          className="mt-auto flex items-center justify-between rounded-full ps-5 pe-1.5 py-1.5 text-[14px] font-medium"
          style={{ background: 'var(--pill-bg)', color: 'var(--pill-fg)' }}>
          {t('dash_open_studio')}
          <span className="flex items-center gap-1 rounded-full px-4 py-2.5 text-[13px]" style={{ background: 'var(--accent-solid)', color: 'var(--on-accent)' }}>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>
      </div>
    </section>
  )
}
