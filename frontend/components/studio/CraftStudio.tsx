'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTheme } from 'next-themes'
import { Loader2, Check, AlertCircle, CloudUpload } from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { mediaApi, projectsApi, templatesApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'

/**
 * The two studios (FilmCraft for video, PhotoCraft for images) run as WebAssembly apps served
 * from `/crafts/<app>/`. They run in a same-origin <iframe> in "host mode" (`?host=parent`):
 *
 * - `<app>:ready`  the studio listens; we send the document to edit with `<app>:open`.
 * - `<app>:save`   every file the studio writes. A document file (.fcproj / .pcraft) is
 *                  uploaded to the media library and linked to the project or template being
 *                  edited (`project_data.craft` / `template_data.craft`); anything else is an
 *                  export and goes to the media library only.
 * - `<app>:dirty`  unsaved changes appeared or went away (FilmCraft only).
 *
 * The studios are English-only; they follow Absat's light/dark mode when they open.
 */
export type CraftApp = 'filmcraft' | 'photocraft'

const DOC_EXT: Record<CraftApp, string[]> = {
  filmcraft: ['.fcproj'],
  photocraft: ['.pcraft'],
}

/** What the studio's document is linked to on the server. */
type Target = { kind: 'project' | 'template'; id: number } | null

/** The craft file a project or template points to. */
export interface CraftFile {
  app: CraftApp
  asset_id: number
  url: string
  name: string
  saved_at: string
}

type SaveState = { kind: 'idle' } | { kind: 'saving'; name: string } | { kind: 'saved'; name: string; export: boolean } | { kind: 'error'; message: string }

function isDocument(app: CraftApp, name: string) {
  const lower = name.toLowerCase()
  return DOC_EXT[app].some((ext) => lower.endsWith(ext))
}

export function CraftStudio({ app }: { app: CraftApp }) {
  const router = useRouter()
  const params = useSearchParams()
  const { resolvedTheme } = useTheme()
  const { t } = useTranslation()
  const frameRef = useRef<HTMLIFrameElement>(null)

  const projectId = params.get('project')
  const templateId = params.get('template')
  const docName = params.get('name')
  const contentType = params.get('type') ?? (app === 'filmcraft' ? 'video' : 'news_image')

  const [target, setTarget] = useState<Target>(
    projectId ? { kind: 'project', id: Number(projectId) } : templateId ? { kind: 'template', id: Number(templateId) } : null,
  )
  const targetRef = useRef(target)
  targetRef.current = target

  const [title, setTitle] = useState<string>(docName ?? '')
  const [ready, setReady] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [save, setSave] = useState<SaveState>({ kind: 'idle' })
  const [notice, setNotice] = useState<string>('')

  // The theme is read once: the studio is reloaded only when the page is.
  const src = useMemo(() => {
    const theme = resolvedTheme === 'light' ? 'light' : 'dark'
    return `/crafts/${app}/index.html?host=parent&theme=${theme}&lang=en`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app, resolvedTheme === undefined])

  /** Send a file to the studio to open. */
  const openInStudio = useCallback(
    (name: string, bytes: ArrayBuffer) => {
      const win = frameRef.current?.contentWindow
      if (!win) return
      const data = new Uint8Array(bytes)
      win.postMessage({ type: `${app}:open`, name, bytes: data }, window.location.origin, [data.buffer])
    },
    [app],
  )

  /** Once the studio is ready: fetch the linked craft file, if any, and open it. */
  const loadDocument = useCallback(async () => {
    const tgt = targetRef.current
    if (!tgt) return
    try {
      const { data } =
        tgt.kind === 'project' ? await projectsApi.get(tgt.id) : await templatesApi.get(tgt.id)
      const record = data as Record<string, unknown>
      setTitle((record.title as string) ?? '')
      const holder = (tgt.kind === 'project' ? record.project_data : record.template_data) as Record<string, unknown> | undefined
      const file = holder?.craft as CraftFile | undefined
      if (!file?.url) {
        if (holder && Object.keys(holder).length > 0 && !file) setNotice(t('studio_legacy'))
        return
      }
      if (file.app !== app) {
        setNotice(t('studio_wrong_app'))
        return
      }
      const res = await fetch(file.url)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      openInStudio(file.name, await res.arrayBuffer())
    } catch {
      setNotice(t('studio_open_failed'))
    }
  }, [app, openInStudio, t])

  /** Store a file the studio wrote. */
  const storeFile = useCallback(
    async (name: string, bytes: Uint8Array) => {
      const doc = isDocument(app, name)
      setSave({ kind: 'saving', name })
      try {
        const form = new FormData()
        form.append('title', name)
        form.append('file', new Blob([bytes as BlobPart]), name)
        const { data: asset } = await mediaApi.upload(form)
        if (!doc) {
          setSave({ kind: 'saved', name, export: true })
          return
        }
        const craft: CraftFile = { app, asset_id: asset.id, url: asset.file, name, saved_at: new Date().toISOString() }
        const tgt = targetRef.current
        if (tgt?.kind === 'template') {
          const { data: current } = await templatesApi.get(tgt.id)
          await templatesApi.update(tgt.id, { template_data: { ...(current.template_data ?? {}), craft } })
        } else if (tgt?.kind === 'project') {
          const { data: current } = await projectsApi.get(tgt.id)
          await projectsApi.update(tgt.id, { project_data: { ...(current.project_data ?? {}), craft } })
        } else {
          // A document with nowhere to go yet becomes a new project.
          const projectTitle = title || name.replace(/\.[^.]+$/, '')
          const { data: created } = await projectsApi.create({
            title: projectTitle,
            content_type: contentType,
            project_data: { craft },
          })
          const next = { kind: 'project' as const, id: created.id as number }
          setTarget(next)
          targetRef.current = next
          setTitle(projectTitle)
          const q = new URLSearchParams(params.toString())
          q.set('project', String(created.id))
          router.replace(`?${q.toString()}`, { scroll: false })
        }
        setDirty(false)
        setSave({ kind: 'saved', name, export: false })
      } catch {
        setSave({ kind: 'error', message: t('studio_save_failed') })
      }
    },
    [app, contentType, params, router, t, title],
  )

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return
      const msg = event.data as { type?: string; name?: string; bytes?: Uint8Array | ArrayBuffer; dirty?: boolean; saveAs?: boolean }
      switch (msg?.type) {
        case `${app}:ready`:
          setReady(true)
          loadDocument()
          break
        case `${app}:save`:
          if (msg.name && msg.bytes) storeFile(msg.name, new Uint8Array(msg.bytes))
          break
        case `${app}:dirty`:
          setDirty(Boolean(msg.dirty))
          break
        case `${app}:failed`:
          setNotice(t('studio_failed'))
          break
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [app, loadDocument, storeFile, t])

  // A studio that was never built (see crafts/README.md) would leave the spinner forever.
  const [missing, setMissing] = useState(false)
  useEffect(() => {
    fetch(`/crafts/${app}/index.html`, { method: 'HEAD' })
      .then((r) => { if (!r.ok || !(r.headers.get('content-type') ?? '').includes('html')) setMissing(true) })
      .catch(() => setMissing(true))
  }, [app])

  // Guard leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  // A saved / exported badge fades after a while.
  useEffect(() => {
    if (save.kind !== 'saved') return
    const timer = setTimeout(() => setSave({ kind: 'idle' }), 4000)
    return () => clearTimeout(timer)
  }, [save])

  const studioName = app === 'filmcraft' ? t('nav_studio_video') : t('nav_studio_photo')

  return (
    <AppShell bleed>
      <div className="flex-1 min-h-0 flex flex-col px-3 sm:px-6 pb-3 sm:pb-5 pt-3 gap-3">
        <div className="flex items-center gap-3 min-h-[34px]">
          <span className="noir-label">{studioName}</span>
          <span className="noir-display text-[18px] truncate">{title || t('studio_untitled')}</span>
          {dirty && <span className="noir-tag">{t('studio_unsaved')}</span>}
          <span className="flex-1" />
          <SaveBadge state={save} t={t} />
          {target && (
            <span className="noir-tag noir-mono">
              {target.kind === 'project' ? t('studio_project') : t('studio_template')} #{target.id}
            </span>
          )}
        </div>
        {notice && (
          <div className="noir-inset flex items-center gap-2 px-4 py-2 text-[13px]" role="status">
            <AlertCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="flex-1">{notice}</span>
            <button className="text-[12px] underline opacity-70 hover:opacity-100" onClick={() => setNotice('')}>
              {t('studio_dismiss')}
            </button>
          </div>
        )}
        <div className="relative flex-1 min-h-0 rounded-[18px] overflow-hidden" style={{ border: '1px solid var(--panel-border)', background: 'var(--bg-0)' }}>
          {missing && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 text-center px-6" style={{ color: 'var(--text-secondary)' }}>
              <AlertCircle className="h-6 w-6" style={{ color: 'var(--accent)' }} />
              <span className="text-[14px]" style={{ color: 'var(--text-primary)' }}>{t('studio_missing')}</span>
              <code className="noir-mono text-[12px]">crafts/build.sh</code>
            </div>
          )}
          {!ready && !missing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none" style={{ color: 'var(--text-secondary)' }}>
              <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--accent)' }} />
              <span className="text-[13px]">{t('studio_loading')}</span>
            </div>
          )}
          <iframe
            ref={frameRef}
            src={src}
            title={studioName}
            className="absolute inset-0 h-full w-full"
            style={{ border: 0, opacity: ready ? 1 : 0, transition: 'opacity .25s' }}
            allow="clipboard-read; clipboard-write; fullscreen"
          />
        </div>
      </div>
    </AppShell>
  )
}

function SaveBadge({ state, t }: { state: SaveState; t: (k: never) => string }) {
  const tt = t as unknown as (k: string, v?: Record<string, string>) => string
  if (state.kind === 'idle') return null
  if (state.kind === 'saving')
    return (
      <span className="noir-tag">
        <CloudUpload className="h-3.5 w-3.5" /> {tt('studio_saving', { name: state.name })}
      </span>
    )
  if (state.kind === 'saved')
    return (
      <span className="noir-tag">
        <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
        {state.export ? tt('studio_exported', { name: state.name }) : tt('studio_saved')}
      </span>
    )
  return (
    <span className="noir-tag" style={{ color: 'var(--accent)' }}>
      <AlertCircle className="h-3.5 w-3.5" /> {state.message}
    </span>
  )
}
