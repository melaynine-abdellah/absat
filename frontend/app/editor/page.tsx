'use client'

import { useState, useEffect, useRef, useMemo, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Undo2, Redo2, ZoomIn, ZoomOut, Download, Save, ArrowLeft,
  Maximize2, Layers, SlidersHorizontal, ChevronDown, ChevronUp,
  Send, Settings2, Copy, ChevronsUp, ChevronsDown,
  Lock, Unlock, Eye, EyeOff, Trash2, X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ContextMenu, type ContextMenuItem } from '@/components/ui/ContextMenu'
import { AutosaveStatus } from '@/components/shared/AutosaveStatus'
import { type Tool } from '@/components/editor/ToolPanel'
import { FloatingDock } from '@/components/editor/FloatingDock'
import { EditorDock } from '@/components/editor/EditorDock'
import { ExportModal } from '@/components/editor/ExportModal'
import { PublishPermissionDialog } from '@/components/editor/PublishPermissionDialog'
import { MaskEditorModal } from '@/components/editor/mask/MaskEditorModal'
import { UploadZone } from '@/components/shared/UploadZone'
import { templatesApi, mediaApi, projectsApi } from '@/lib/api'
import { getUser } from '@/lib/auth'
import { useTranslation } from '@/lib/i18n'
import ToolNav from '@/components/layout/ToolNav'
import type { DesignElement, ExportFn, LayerPermissions } from '@/components/editor/DesignCanvas'

// ─── Lazy (Konva requires browser) ───────────────────────────────────────────
const DesignCanvas  = dynamic(
  () => import('@/components/editor/DesignCanvas').then((m) => m.DesignCanvas),
  { ssr: false, loading: () => <CanvasLoader /> }
)
function CanvasLoader() {
  const { t } = useTranslation()
  return (
    <div className="flex-1 flex items-center justify-center bg-[var(--bg-1)]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
        <p className="text-xs text-[var(--text-muted)]">{t('ed_loading')}</p>
      </div>
    </div>
  )
}

// ─── Canvas presets ───────────────────────────────────────────────────────────
const CANVAS_PRESETS: Record<string, { w: number; h: number; label: string }> = {
  news_image:   { w: 1200, h: 675,  label: '1200 × 675 — News Image (16:9)'  },
  social_post:  { w: 1080, h: 1080, label: '1080 × 1080 — Social Post (1:1)' },
  social_story: { w: 1080, h: 1920, label: '1080 × 1920 — Story (9:16)'      },
  video:        { w: 1920, h: 1080, label: '1920 × 1080 — Video (16:9)'      },
  custom:       { w: 1200, h: 675,  label: 'Custom size'                      },
}

// ─── Default elements for each template type ─────────────────────────────────
function defaultElements(type: string): DesignElement[] {
  const base: DesignElement[] = [
    {
      id: 'headline', type: 'text',
      x: 60, y: 60,
      text: 'عنوان الخبر هنا',
      fontSize: 60, fontFamily: 'Arial, sans-serif',
      fill: '#F0F0F4', opacity: 1, draggable: true, width: 900,
    },
    {
      id: 'subline', type: 'text',
      x: 60, y: 148,
      text: 'تفاصيل الخبر والمعلومات الإضافية',
      fontSize: 30, fontFamily: 'Arial, sans-serif',
      fill: '#9898B0', opacity: 1, draggable: true, width: 700,
    },
    {
      id: 'accent-bar', type: 'rect',
      x: 0, y: 667, width: 1200, height: 8,
      fill: '#156D9E', opacity: 1, draggable: false,
    },
  ]
  if (type === 'social_post') {
    return [
      {
        id: 'headline', type: 'text',
        x: 80, y: 420,
        text: 'Your Headline Here',
        fontSize: 64, fontFamily: 'Impact, sans-serif',
        fill: '#FFFFFF', opacity: 1, draggable: true, width: 920,
        align: 'center',
      },
    ]
  }
  return base
}

type HistoryEntry = DesignElement[]

// ─── Mask-editor backdrop ─────────────────────────────────────────────────────
// The mask editor paints over a raster. Images use their own bitmap; shapes,
// text and lines get a quick snapshot of their appearance at their bounding box
// so the painted mask resolution matches how it's composited on the canvas.
function elementBackdrop(el: DesignElement): string | undefined {
  if (el.type === 'image') return el.src
  if (typeof document === 'undefined') return undefined

  let w = 100, h = 100
  if (el.type === 'rect')        { w = Math.max(1, el.width ?? 120);  h = Math.max(1, el.height ?? 80) }
  else if (el.type === 'circle') { const r = el.radius ?? 50; w = h = Math.max(1, 2 * r) }
  else if (el.type === 'line') {
    const p = el.points ?? [0, 0, 100, 0]
    const xs = p.filter((_, i) => i % 2 === 0), ys = p.filter((_, i) => i % 2 === 1)
    w = Math.max(1, Math.max(...xs) - Math.min(...xs))
    h = Math.max(1, (Math.max(...ys) - Math.min(...ys)) || (el.strokeWidth ?? 2) * 3)
  } else { // text
    w = Math.max(1, el.width ?? 400)
    h = Math.max(1, Math.round((el.fontSize ?? 28) * (el.lineHeight ?? 1.25) * 1.4))
  }

  const c = document.createElement('canvas')
  c.width = Math.round(w); c.height = Math.round(h)
  const ctx = c.getContext('2d')
  if (!ctx) return undefined

  if (el.type === 'rect') {
    ctx.fillStyle = el.fill ?? '#3B5BDB'
    const r = Math.min(el.cornerRadius ?? 0, w / 2, h / 2)
    if (r > 0 && 'roundRect' in ctx) { ctx.beginPath(); (ctx as CanvasRenderingContext2D).roundRect(0, 0, w, h, r); ctx.fill() }
    else ctx.fillRect(0, 0, w, h)
  } else if (el.type === 'circle') {
    ctx.fillStyle = el.fill ?? '#3B5BDB'
    ctx.beginPath(); ctx.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2); ctx.fill()
  } else if (el.type === 'line') {
    ctx.strokeStyle = el.stroke ?? '#FFFFFF'; ctx.lineWidth = el.strokeWidth ?? 2; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke()
  } else { // text
    ctx.fillStyle = el.fill ?? '#FFFFFF'
    const weight = (el.fontStyle ?? '').includes('bold') ? 'bold ' : ''
    ctx.font = `${weight}${el.fontSize ?? 28}px ${el.fontFamily ?? 'sans-serif'}`
    ctx.textBaseline = 'middle'
    ctx.textAlign = (el.align ?? 'left') as CanvasTextAlign
    const tx = el.align === 'right' ? w - 2 : el.align === 'center' ? w / 2 : 2
    ctx.fillText(el.text ?? 'Text', tx, h / 2)
  }
  return c.toDataURL()
}

// ─── Editor inner ─────────────────────────────────────────────────────────────
function EditorContent() {
  const searchParams  = useSearchParams()
  const router        = useRouter()
  const { t }         = useTranslation()
  const templateId    = searchParams.get('template')
  const projectId     = searchParams.get('project')
  const templateType  = searchParams.get('type') ?? 'news_image'
  const templateName  = searchParams.get('name') ?? 'Untitled'

  const preset        = CANVAS_PRESETS[templateType] ?? CANVAS_PRESETS.news_image
  const [canvasW, setCanvasW] = useState(preset.w)
  const [canvasH, setCanvasH] = useState(preset.h)

  const [activeTool,   setActiveTool]   = useState<Tool>('select')
  const [elements,     setElements]     = useState<DesignElement[]>(() => defaultElements(templateType))
  const [selectedId,   setSelectedId]   = useState<string | null>(null)
  const [zoom,         setZoom]         = useState(0.55)
  const [saving,       setSaving]       = useState(false)
  const [saved,        setSaved]        = useState(false)
  const [saveError,    setSaveError]    = useState(false)
  const [exportOpen,   setExportOpen]   = useState(false)
  const [publishOpen,  setPublishOpen]  = useState(false)
  const [showUpload,   setShowUpload]   = useState(false)
  const [previewOpen,  setPreviewOpen]  = useState(false)
  const [previewSrc,   setPreviewSrc]   = useState<string | null>(null)
  const [maskEditOpen, setMaskEditOpen] = useState(false)
  const [savedProjectId, setSavedProjectId] = useState<string | null>(null)
  const [bgColor,      setBgColor]      = useState('#0C0C18')
  const [showPresets,  setShowPresets]  = useState(false)
  const [templateStatus,  setTemplateStatus]  = useState<string>('draft')
  const [savedTemplateId, setSavedTemplateId] = useState<string | null>(null)
  const [editableLayers,  setEditableLayers]  = useState<Record<string, LayerPermissions>>({})
  const [user,            setUser]            = useState<ReturnType<typeof getUser>>(null)
  const [canvasCtx,       setCanvasCtx]       = useState<{ x: number; y: number; items: ContextMenuItem[] } | null>(null)

  useEffect(() => { setUser(getUser()) }, [])

  const effectiveTemplateId = savedTemplateId ?? templateId
  const effectiveProjectId  = savedProjectId ?? projectId
  const isDesigner = user?.role === 'designer' || user?.role === 'admin'
  const isEditor   = user?.role === 'editor'

  const history         = useRef<HistoryEntry[]>([defaultElements(templateType)])
  const historyIdx      = useRef(0)
  const exportFn        = useRef<ExportFn | null>(null)
  const replaceInputRef = useRef<HTMLInputElement>(null)
  const replaceTargetId = useRef<string | null>(null)

  // Load template (base design + editor permissions), then overlay any saved
  // project_data — the editor's filled-in progress takes precedence so the
  // shared template stays pristine.
  useEffect(() => {
    if (!templateId && !projectId) return
    let cancelled = false

    function applyData(data: { elements?: DesignElement[]; bgColor?: string; canvas?: { width?: number; height?: number } } | null | undefined) {
      if (!data?.elements?.length) return
      setElements(data.elements)
      history.current = [data.elements]
      historyIdx.current = 0
      if (data.bgColor) setBgColor(data.bgColor)
      if (data.canvas) {
        setCanvasW(data.canvas.width ?? canvasW)
        setCanvasH(data.canvas.height ?? canvasH)
      }
    }

    async function load() {
      if (templateId) {
        try {
          const res = await templatesApi.get(Number(templateId))
          if (cancelled) return
          if (res.data.status) setTemplateStatus(res.data.status)
          if (res.data.editable_layers) setEditableLayers(res.data.editable_layers)
          applyData(res.data.template_data)
        } catch { /* keep defaults */ }
      }
      if (projectId) {
        try {
          const pres = await projectsApi.get(Number(projectId))
          if (cancelled) return
          // Inherit permissions from the linked template if not already loaded
          if (!templateId && pres.data.template_detail?.editable_layers) {
            setEditableLayers(pres.data.template_detail.editable_layers)
          }
          // Overlay saved progress (if the editor has saved before)
          applyData(pres.data.project_data)
        } catch { /* project may not exist yet */ }
      }
    }
    load()
    return () => { cancelled = true }
  }, [templateId, projectId])

  // ── Keyboard shortcuts ──────────────────────────────────────────────────────
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'

      if (!inInput) {
        if (e.key === 'v') setActiveTool('select')
        if (e.key === 't') setActiveTool('text')
        if (e.key === 'i') { setActiveTool('image'); setShowUpload(true) }
        if (e.key === 'r') setActiveTool('rect')
        if (e.key === 'c') setActiveTool('circle')
        if (e.key === 'l') setActiveTool('line')

        if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
          handleDelete()
        }

        if (e.metaKey && e.key === 'd' && selectedId) {
          e.preventDefault()
          handleDuplicate()
        }

        // Z-order
        if (e.metaKey && e.altKey && e.key === 'ArrowUp'   && selectedId) { e.preventDefault(); bringForward() }
        if (e.metaKey && e.altKey && e.key === 'ArrowDown' && selectedId) { e.preventDefault(); sendBackward() }
      }

      if (e.metaKey && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
      if (e.metaKey && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redo() }
      if (e.metaKey && e.key === 's') { e.preventDefault(); handleSave() }
      if (e.key === 'Escape') setSelectedId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId, elements])

  // ── History ─────────────────────────────────────────────────────────────────
  function pushHistory(els: DesignElement[]) {
    const next = history.current.slice(0, historyIdx.current + 1)
    next.push(els)
    if (next.length > 60) next.shift()
    history.current = next
    historyIdx.current = next.length - 1
  }

  function changeElements(els: DesignElement[]) {
    setElements(els)
    pushHistory(els)
  }

  function undo() {
    if (historyIdx.current <= 0) return
    historyIdx.current--
    setElements(history.current[historyIdx.current])
  }

  function redo() {
    if (historyIdx.current >= history.current.length - 1) return
    historyIdx.current++
    setElements(history.current[historyIdx.current])
  }

  const canUndo = historyIdx.current > 0
  const canRedo = historyIdx.current < history.current.length - 1

  // ── Element ops ─────────────────────────────────────────────────────────────
  function handleDelete() {
    if (!selectedId) return
    changeElements(elements.filter((el) => el.id !== selectedId))
    setSelectedId(null)
  }

  function handleDuplicate() {
    if (!selectedId) return
    const src = elements.find((el) => el.id === selectedId)
    if (!src) return
    const copy: DesignElement = { ...src, id: `${src.type}-${Date.now()}`, x: src.x + 20, y: src.y + 20 }
    changeElements([...elements, copy])
    setSelectedId(copy.id)
  }

  function bringForward() {
    if (!selectedId) return
    const idx = elements.findIndex((el) => el.id === selectedId)
    if (idx >= elements.length - 1) return
    const next = [...elements]
    ;[next[idx], next[idx + 1]] = [next[idx + 1], next[idx]]
    changeElements(next)
  }

  function sendBackward() {
    if (!selectedId) return
    const idx = elements.findIndex((el) => el.id === selectedId)
    if (idx <= 0) return
    const next = [...elements]
    ;[next[idx], next[idx - 1]] = [next[idx - 1], next[idx]]
    changeElements(next)
  }

  function handleElementChange(updates: Partial<DesignElement>) {
    if (!selectedId) return
    const next = elements.map((el) => el.id === selectedId ? { ...el, ...updates } : el)
    changeElements(next)
  }

  // ── Canvas context menu ──────────────────────────────────────────────────────
  function showCanvasContextMenu(x: number, y: number, elementId: string | null) {
    if (!elementId) { setCanvasCtx(null); return }
    const el  = elements.find((e) => e.id === elementId)
    if (!el) return
    setSelectedId(elementId)
    const idx     = elements.findIndex((e) => e.id === elementId)
    const isTop   = idx === elements.length - 1
    const isBot   = idx === 0
    const items: ContextMenuItem[] = [
      {
        type: 'action', label: t('ctx_duplicate'),
        icon: <Copy className="h-3.5 w-3.5" />, shortcut: '⌘D',
        onClick: () => {
          const copy: DesignElement = { ...el, id: `${el.type}-${Date.now()}`, x: el.x + 20, y: el.y + 20 }
          changeElements([...elements, copy])
          setSelectedId(copy.id)
        },
      },
      { type: 'divider' },
      {
        type: 'action', label: t('ctx_bring_fwd'),
        icon: <ChevronUp className="h-3.5 w-3.5" />, disabled: isTop,
        onClick: () => {
          const next = [...elements]
          ;[next[idx], next[idx + 1]] = [next[idx + 1], next[idx]]
          changeElements(next)
        },
      },
      {
        type: 'action', label: t('ctx_send_bwd'),
        icon: <ChevronDown className="h-3.5 w-3.5" />, disabled: isBot,
        onClick: () => {
          const next = [...elements]
          ;[next[idx], next[idx - 1]] = [next[idx - 1], next[idx]]
          changeElements(next)
        },
      },
      {
        type: 'action', label: t('ctx_to_front'),
        icon: <ChevronsUp className="h-3.5 w-3.5" />, disabled: isTop,
        onClick: () => {
          const rest = elements.filter((e) => e.id !== elementId)
          changeElements([...rest, el])
        },
      },
      {
        type: 'action', label: t('ctx_to_back'),
        icon: <ChevronsDown className="h-3.5 w-3.5" />, disabled: isBot,
        onClick: () => {
          const rest = elements.filter((e) => e.id !== elementId)
          changeElements([el, ...rest])
        },
      },
      { type: 'divider' },
      {
        type: 'action',
        label: el.locked ? t('ed_unlock_layer') : t('ed_lock_layer'),
        icon: el.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />,
        onClick: () => changeElements(elements.map((e) => e.id === elementId ? { ...e, locked: !e.locked } : e)),
      },
      {
        type: 'action',
        label: el.visible === false ? t('ed_show_layer') : t('ed_hide_layer'),
        icon: el.visible === false ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />,
        onClick: () => changeElements(elements.map((e) => e.id === elementId ? { ...e, visible: el.visible !== false ? false : true } : e)),
      },
      { type: 'divider' },
      {
        type: 'action', label: t('ctx_delete'),
        icon: <Trash2 className="h-3.5 w-3.5" />, danger: true,
        onClick: () => {
          changeElements(elements.filter((e) => e.id !== elementId))
          setSelectedId(null)
        },
      },
    ]
    setCanvasCtx({ x, y, items })
  }

  // Upload any blob: images to the server so other users can load them, and
  // return the elements with their src swapped to the persisted server URL.
  async function resolveBlobImages(): Promise<DesignElement[]> {
    const blobImages = elements.filter(
      (el) => el.type === 'image' && el.src?.startsWith('blob:')
    )
    if (blobImages.length === 0) return elements
    const replacements: Record<string, string> = {}
    await Promise.all(blobImages.map(async (el) => {
      try {
        const blob = await fetch(el.src!).then((r) => r.blob())
        const ext  = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg'
        const file = new File([blob], `canvas-image-${el.id}.${ext}`, { type: blob.type })
        const form = new FormData()
        form.append('file', file)
        form.append('title', `canvas-image-${el.id}`)
        const res = await mediaApi.upload(form)
        const serverUrl: string = res.data?.file ?? res.data?.url
        if (serverUrl) replacements[el.id] = serverUrl
      } catch {
        // keep blob URL if upload fails — save still proceeds
      }
    }))
    if (Object.keys(replacements).length === 0) return elements
    const resolved = elements.map((el) =>
      replacements[el.id] ? { ...el, src: replacements[el.id] } : el
    )
    setElements(resolved) // keep live state on server URLs for subsequent saves
    return resolved
  }

  function mapContentType(type: string): string {
    if (type === 'social_post' || type === 'social_story') return 'social_post'
    if (type === 'video') return 'video'
    return 'news_image'
  }

  // ── Save (designer/admin → template) ─────────────────────────────────────────
  async function handleSave() {
    setSaving(true); setSaveError(false)

    const resolvedElements = await resolveBlobImages()

    const payload = {
      template_data: {
        elements: resolvedElements,
        bgColor,
        canvas: { width: canvasW, height: canvasH },
      },
    }
    try {
      if (effectiveTemplateId) {
        await templatesApi.update(Number(effectiveTemplateId), payload)
      } else {
        // No ID yet — create a new draft template
        const res = await templatesApi.create({
          title: templateName,
          template_type: templateType,
          status: 'draft',
          ...payload,
        })
        const newId = res.data?.id
        if (newId) {
          setSavedTemplateId(String(newId))
          router.replace(`/editor?template=${newId}&type=${templateType}&name=${encodeURIComponent(templateName)}`, { scroll: false })
        }
      }
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch {
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  // ── Save (editor → their own Project, leaving the template untouched) ────────
  async function handleEditorSave() {
    setSaving(true); setSaveError(false)

    const resolvedElements = await resolveBlobImages()
    const project_data = {
      elements: resolvedElements,
      bgColor,
      canvas: { width: canvasW, height: canvasH },
    }

    try {
      const targetId = effectiveProjectId
      if (targetId) {
        await projectsApi.update(Number(targetId), { project_data, status: 'in_progress' })
      } else {
        const res = await projectsApi.create({
          title:        templateName,
          content_type: mapContentType(templateType),
          template:     templateId ? Number(templateId) : undefined,
          status:       'in_progress',
          project_data,
        })
        const newId = res.data?.id
        if (newId) {
          setSavedProjectId(String(newId))
          const q = new URLSearchParams({ project: String(newId), type: templateType, name: templateName })
          if (templateId) q.set('template', templateId)
          router.replace(`/editor?${q.toString()}`, { scroll: false })
        }
      }
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch {
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  // ── Preview (clean render, no selection handles) ─────────────────────────────
  function handlePreview() {
    setSelectedId(null)
    // setTimeout (not rAF) so the snapshot still fires when the tab is hidden —
    // rAF is paused for background tabs, which would silently skip the preview.
    setTimeout(() => {
      try {
        const url = exportFn.current?.(2, 'image/png')
        if (url) { setPreviewSrc(url); setPreviewOpen(true) }
      } catch { /* tainted canvas (rare for same-origin uploads) — skip preview */ }
    }, 40)
  }

  // ── Export ──────────────────────────────────────────────────────────────────
  async function handleExport(format: string, quality: string) {
    if (!exportFn.current) return
    const pixelRatio = quality === 'web' ? 1 : quality === 'social' ? 2 : 4
    const mimeMap: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }
    const mimeType = mimeMap[format] ?? 'image/png'
    const dataURL  = exportFn.current(pixelRatio, mimeType)
    if (!dataURL) return
    const a = document.createElement('a')
    a.href = dataURL
    a.download = `${templateName.replace(/\s+/g, '-')}.${format}`
    a.click()
  }

  function triggerReplaceImage(id?: string) {
    replaceTargetId.current = id ?? selectedId
    replaceInputRef.current?.click()
  }

  function handleReplaceImageFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    const targetId = replaceTargetId.current ?? selectedId
    if (!file || !targetId) return
    e.target.value = ''
    const src = URL.createObjectURL(file)
    changeElements(elements.map((el) => el.id === targetId ? { ...el, src } : el))
    replaceTargetId.current = null
  }

  // Update a specific element by id (used by the editor's fields panel).
  function updateElementById(id: string, updates: Partial<DesignElement>) {
    changeElements(elements.map((el) => el.id === id ? { ...el, ...updates } : el))
  }

  async function handleImageUpload(files: File[]) {
    const newEls: DesignElement[] = []
    for (const file of files) {
      const src = URL.createObjectURL(file)
      const img = await new Promise<HTMLImageElement>((resolve) => {
        const el = new window.Image()
        el.onload = () => resolve(el)
        el.src = src
      })
      const maxW  = canvasW * 0.65
      const maxH  = canvasH * 0.65
      const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight)
      const w     = Math.round(img.naturalWidth  * scale)
      const h     = Math.round(img.naturalHeight * scale)
      newEls.push({
        id:       `img-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        type:     'image',
        x:        Math.round((canvasW - w) / 2),
        y:        Math.round((canvasH - h) / 2),
        width:    w,
        height:   h,
        src,
        opacity:  1,
        draggable: true,
      })
    }
    changeElements([...elements, ...newEls])
    setShowUpload(false)
    setActiveTool('select')
    if (newEls.length > 0) setSelectedId(newEls[newEls.length - 1].id)
  }

  const selectedElement = elements.find((el) => el.id === selectedId) ?? null

  // Stable raster backdrop for the mask editor (recomputed only when the modal
  // opens for a different element — keeps painting from resetting on re-render).
  const maskBackdrop = useMemo(
    () => (maskEditOpen && selectedElement ? elementBackdrop(selectedElement) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [maskEditOpen, selectedId],
  )

  // ── Zoom helpers ─────────────────────────────────────────────────────────────
  const zoomIn  = () => setZoom((z) => Math.min(3, parseFloat((z + 0.1).toFixed(1))))
  const zoomOut = () => setZoom((z) => Math.max(0.1, parseFloat((z - 0.1).toFixed(1))))
  const zoomFit = () => {
    const vw = window.innerWidth  - (isEditor ? 0 : 48) - 12 - 300
    const vh = window.innerHeight - 52 - 40
    setZoom(Math.min(0.95, Math.min(vw / canvasW, vh / canvasH)))
  }

  // Editors get an auto-fitted canvas on entry — they don't manage zoom manually.
  useEffect(() => {
    if (!isEditor) return
    const id = setTimeout(zoomFit, 80)
    return () => clearTimeout(id)
  }, [isEditor, canvasW, canvasH])

  return (
    <div className="flex flex-col h-dvh overflow-hidden bg-[var(--bg-0)] rail-offset" style={{ '--panel-width': '220px' } as React.CSSProperties}>

      <ToolNav />

      {/* ── Editor (simplified) top bar ──────────────────────────────────────── */}
      {isEditor && (
        <header
          className="flex items-center gap-2 px-3 shrink-0 bg-[var(--bg-1)]"
          style={{
            height: 50,
            borderBottom: '1px solid var(--border-subtle)',
            boxShadow: '0 1px 0 rgba(var(--fg-rgb),0.03)',
          }}
        >
          <Button variant="ghost" size="icon-sm" onClick={() => router.back()} title="Back">
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />

          {/* Zoom (navigation only) */}
          <div className="flex items-center gap-0.5 bg-[var(--bg-2)] border border-[var(--border-subtle)] rounded-lg px-1 py-0.5">
            <button onClick={zoomOut} className="h-6 w-6 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors" title="Zoom out">
              <ZoomOut className="h-3 w-3" />
            </button>
            <button onClick={zoomFit} className="text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] w-10 text-center transition-colors tabular-nums">
              {Math.round(zoom * 100)}%
            </button>
            <button onClick={zoomIn} className="h-6 w-6 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors" title="Zoom in">
              <ZoomIn className="h-3 w-3" />
            </button>
          </div>

          {/* Title */}
          <div className="flex items-center gap-1.5 px-1.5 min-w-0">
            <span className="font-semibold text-sm truncate max-w-[200px] text-[var(--text-primary)]">{templateName}</span>
          </div>

          <div className="flex-1" />

          <AutosaveStatus saving={saving} saved={saved} error={saveError} />

          <Button variant="ghost" size="sm" onClick={handlePreview}>
            <Eye className="h-3.5 w-3.5" />
            {t('es_preview')}
          </Button>

          <Button variant="ghost" size="sm" onClick={() => setExportOpen(true)}>
            <Download className="h-3.5 w-3.5" />
            {t('export')}
          </Button>

          <Button variant="default" size="sm" onClick={handleEditorSave} loading={saving}>
            <Save className="h-3.5 w-3.5" />
            {t('es_save_project')}
          </Button>
        </header>
      )}

      {/* ── Top bar (designer / admin) ───────────────────────────────────────── */}
      {!isEditor && (
      <header
        className="flex items-center gap-1.5 px-3 shrink-0 bg-[var(--bg-1)]"
        style={{
          height: 50,
          borderBottom: '1px solid var(--border-subtle)',
          boxShadow: '0 1px 0 rgba(var(--fg-rgb),0.03)',
        }}
      >
        {/* Back */}
        <Button variant="ghost" size="icon-sm" onClick={() => router.back()} title="Back">
          <ArrowLeft className="h-4 w-4" />
        </Button>

        <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />

        {/* Undo / Redo */}
        <Button variant="ghost" size="icon-sm" onClick={undo} disabled={!canUndo} title="Undo (⌘Z)">
          <Undo2 className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={redo} disabled={!canRedo} title="Redo (⌘⇧Z)">
          <Redo2 className="h-3.5 w-3.5" />
        </Button>

        <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />

        {/* Zoom cluster */}
        <div className="flex items-center gap-0.5 bg-[var(--bg-2)] border border-[var(--border-subtle)] rounded-lg px-1 py-0.5">
          <button
            onClick={zoomOut}
            className="h-6 w-6 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors"
            title="Zoom out"
          >
            <ZoomOut className="h-3 w-3" />
          </button>
          <button
            onClick={zoomFit}
            className="text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] w-10 text-center transition-colors tabular-nums"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={zoomIn}
            className="h-6 w-6 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors"
            title="Zoom in"
          >
            <ZoomIn className="h-3 w-3" />
          </button>
          <button
            onClick={zoomFit}
            className="h-6 w-6 flex items-center justify-center rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors"
            title="Fit to window"
          >
            <Maximize2 className="h-3 w-3" />
          </button>
        </div>

        <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />

        {/* Canvas name + preset picker */}
        <div className="relative">
          <button
            onClick={() => setShowPresets((v) => !v)}
            className="flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-3)] transition-colors"
          >
            <span className="font-semibold truncate max-w-[130px] text-[var(--text-primary)]">{templateName}</span>
            <span className="text-[var(--text-muted)] font-mono text-[10px]">{canvasW}×{canvasH}</span>
            <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
          </button>

          <AnimatePresence>
            {showPresets && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0,  scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                transition={{ duration: 0.15 }}
                className="absolute top-full left-0 mt-1.5 z-50 w-72 rounded-2xl shadow-2xl overflow-hidden"
                style={{
                  background: 'var(--bg-2)',
                  border: '1px solid var(--border-default)',
                  boxShadow: '0 20px 60px rgba(0,0,0,0.6), 0 0 0 1px rgba(var(--fg-rgb),0.04)',
                }}
                onMouseLeave={() => setShowPresets(false)}
              >
                {/* Background color */}
                <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)]">
                  <span className="editor-section-label flex-1">{t('ed_background')}</span>
                  <div className="relative w-6 h-6 rounded-md overflow-hidden border border-[rgba(var(--fg-rgb),0.1)] shrink-0">
                    <div className="absolute inset-0 rounded-md pointer-events-none" style={{ background: bgColor }} />
                    <input
                      type="color" value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      className="absolute inset-0 w-[200%] h-[200%] -top-1 -left-1 cursor-pointer opacity-0"
                      aria-label={t('ed_background')}
                    />
                  </div>
                  <input
                    type="text" value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-20 text-[11px] font-mono text-[var(--text-primary)] bg-[var(--bg-3)] border border-[var(--border-subtle)] rounded-md px-2 py-1 focus:outline-none focus:border-[var(--accent)]/50 uppercase"
                    maxLength={9}
                  />
                </div>

                {/* Preset sizes */}
                <div className="p-1.5">
                  {Object.entries(CANVAS_PRESETS).filter(([k]) => k !== 'custom').map(([key, p]) => (
                    <button
                      key={key}
                      onClick={() => { setCanvasW(p.w); setCanvasH(p.h); setShowPresets(false); setTimeout(zoomFit, 50) }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-3)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex-1" />

        {/* Autosave status */}
        <AutosaveStatus saving={saving} saved={saved} error={saveError} />

        {/* Template status badge */}
        {effectiveTemplateId && (
          <span className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border ${
            templateStatus === 'published'
              ? 'bg-[var(--success)]/8 text-[var(--success)] border-[var(--success)]/18'
              : templateStatus === 'pending_review'
              ? 'bg-amber-500/8 text-amber-400 border-amber-500/18'
              : 'bg-[rgba(var(--fg-rgb),0.03)] text-[var(--text-muted)] border-[rgba(var(--fg-rgb),0.07)]'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${
              templateStatus === 'published'
                ? 'bg-[var(--success)]'
                : templateStatus === 'pending_review'
                ? 'bg-amber-400'
                : 'bg-[var(--text-muted)]'
            }`} />
            {templateStatus === 'published'
              ? t('pub_status_published')
              : templateStatus === 'pending_review'
              ? t('pub_status_pending')
              : t('pub_status_draft')}
          </span>
        )}

        <div className="w-px h-4 bg-[var(--border-subtle)] mx-0.5" />

        {/* Action buttons — right-aligned with priority order */}
        <div className="flex items-center gap-1.5">
          {/* Export — always available */}
          <Button variant="ghost" size="sm" onClick={() => setExportOpen(true)}>
            <Download className="h-3.5 w-3.5" />
            {t('export')}
          </Button>

          {/* Save — designers only */}
          {isDesigner && (
            <Button variant="default" size="sm" onClick={handleSave} loading={saving}>
              <Save className="h-3.5 w-3.5" />
              {t('save')}
            </Button>
          )}

          {/* Publish — highest priority, accent treatment */}
          {isDesigner && effectiveTemplateId && templateStatus === 'draft' && (
            <Button
              variant="accent"
              size="sm"
              onClick={() => setPublishOpen(true)}
              className="shadow-[0_0_20px_rgba(var(--accent-rgb),0.15)]"
            >
              <Send className="h-3.5 w-3.5" />
              {t('pub_btn')}
            </Button>
          )}

          {/* Edit permissions — after publish */}
          {isDesigner && effectiveTemplateId && templateStatus !== 'draft' && (
            <Button variant="default" size="sm" onClick={() => setPublishOpen(true)}>
              <Settings2 className="h-3.5 w-3.5" />
              {t('pub_edit_btn')}
            </Button>
          )}
        </div>
      </header>
      )}

      {/* ── Editor body ──────────────────────────────────────────────────────── */}
      <div className="flex flex-1 overflow-hidden">

        {/* Centre: canvas (full-width — chrome floats over it for designers) */}
        <div className="flex-1 overflow-hidden relative">
          <DesignCanvas
            width={canvasW}
            height={canvasH}
            zoom={zoom}
            activeTool={activeTool}
            elements={elements}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onChange={changeElements}
            onExportReady={(fn) => { exportFn.current = fn }}
            bgColor={bgColor}
            editableLayers={editableLayers}
            isEditor={isEditor ?? false}
            onContextMenu={showCanvasContextMenu}
          />

          {/* Floating glass dock — designers/admins: Tools · Properties · Layers · Canvas */}
          {!isEditor && (
            <FloatingDock
              activeTool={activeTool}
              onToolChange={(tool) => {
                setActiveTool(tool)
                if (tool === 'image') setShowUpload(true)
              }}
              hasSelection={!!selectedId}
              onDelete={selectedId ? handleDelete : undefined}
              onDuplicate={selectedId ? handleDuplicate : undefined}
              selected={selectedElement}
              onChange={handleElementChange}
              onReplaceImage={() => triggerReplaceImage()}
              onEditMask={() => setMaskEditOpen(true)}
              elements={elements}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onElementsChange={changeElements}
              bgColor={bgColor}
              onBgColor={setBgColor}
              canvasW={canvasW}
              canvasH={canvasH}
              onCanvasSize={(w, h) => { setCanvasW(w); setCanvasH(h); setTimeout(zoomFit, 50) }}
              presets={CANVAS_PRESETS}
            />
          )}

          {/* Floating glass dock — editors: guided Content + View (simplified) */}
          {isEditor && (
            <EditorDock
              elements={elements}
              editableLayers={editableLayers}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onFieldChange={updateElementById}
              onReplaceImage={triggerReplaceImage}
              zoom={zoom}
              onZoomIn={zoomIn}
              onZoomOut={zoomOut}
              onZoomFit={zoomFit}
            />
          )}
        </div>
      </div>

      {/* ── Canvas context menu ───────────────────────────────────────────────── */}
      {canvasCtx && (
        <ContextMenu
          x={canvasCtx.x}
          y={canvasCtx.y}
          items={canvasCtx.items}
          onClose={() => setCanvasCtx(null)}
        />
      )}

      {/* Hidden file input for replacing a selected image element */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleReplaceImageFile}
      />

      {/* ── Image upload overlay ──────────────────────────────────────────────── */}
      <AnimatePresence>
        {showUpload && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-[var(--overlay-bg)] backdrop-blur-sm flex items-center justify-center"
            onClick={() => { setShowUpload(false); setActiveTool('select') }}
          >
            <motion.div
              initial={{ scale: 0.95, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 16 }}
              className="w-full max-w-md bg-[var(--bg-2)] border border-[var(--border-default)] rounded-2xl p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-sm font-bold text-[var(--text-primary)] mb-1">{t('ed_add_image')}</h3>
              <p className="text-xs text-[var(--text-muted)] mb-4">{t('ed_img_desc')}</p>
              <UploadZone accept="image/*" multiple onChange={handleImageUpload} label={t('ed_drop_images')} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Preview modal (clean rendered result) ─────────────────────────────── */}
      <AnimatePresence>
        {previewOpen && previewSrc && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-[var(--overlay-bg)] backdrop-blur-md flex flex-col items-center justify-center p-6 gap-4"
            onClick={() => setPreviewOpen(false)}
          >
            <div className="flex items-center gap-3 self-center">
              <span className="text-sm font-semibold text-[var(--text-primary)]">{t('es_preview_title')}</span>
            </div>
            <motion.img
              key={previewSrc}
              src={previewSrc}
              alt={t('es_preview_title')}
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-[90vw] max-h-[78vh] rounded-xl shadow-2xl object-contain"
              style={{ border: '1px solid var(--border-default)' }}
            />
            <div className="flex items-center gap-2">
              <Button variant="default" size="sm" onClick={() => setPreviewOpen(false)}>
                <X className="h-3.5 w-3.5" />
                {t('es_close')}
              </Button>
              <Button variant="accent" size="sm" onClick={() => { setPreviewOpen(false); setExportOpen(true) }}>
                <Download className="h-3.5 w-3.5" />
                {t('export')}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Layer-mask editor (any element, designers/admins) ─────────────────── */}
      {maskEditOpen && selectedElement && (
        <MaskEditorModal
          open={maskEditOpen}
          src={maskBackdrop}
          mask={selectedElement.mask}
          onClose={() => setMaskEditOpen(false)}
          onApply={(mask) => handleElementChange({ mask })}
        />
      )}

      {/* ── Export modal ──────────────────────────────────────────────────────── */}
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} onExport={handleExport} />

      {/* ── Publish / edit-permissions dialog ────────────────────────────────── */}
      {effectiveTemplateId && (
        <PublishPermissionDialog
          open={publishOpen}
          onClose={() => setPublishOpen(false)}
          templateId={Number(effectiveTemplateId)}
          elements={elements}
          mode={templateStatus === 'draft' ? 'publish' : 'edit'}
          initialPerms={templateStatus !== 'draft' ? editableLayers : undefined}
          onSuccess={(savedPerms) => {
            if (templateStatus === 'draft') {
              setTemplateStatus('pending_review')
            } else if (savedPerms) {
              setEditableLayers(savedPerms)
            }
          }}
        />
      )}
    </div>
  )
}

export default function EditorPage() {
  return (
    <Suspense fallback={<CanvasLoader />}>
      <EditorContent />
    </Suspense>
  )
}
