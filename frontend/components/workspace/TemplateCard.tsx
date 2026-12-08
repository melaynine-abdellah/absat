'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Play, Eye, Pencil, Clock, Star, Layers, MessageSquare } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ContextMenu, type ContextMenuItem } from '@/components/ui/ContextMenu'
import { TemplateThumbnail } from '@/components/workspace/TemplateThumbnail'
import { templateTypeLabel, templateTypeBadgeClass, formatRelative } from '@/lib/utils'
import { getUser } from '@/lib/auth'
import { useTranslation } from '@/lib/i18n'

interface Template {
  id:            number
  title:         string
  template_type: string
  description?:  string
  thumbnail?:    string
  review_note?:  string
  template_data?: { elements?: unknown[]; bgColor?: string; canvas?: { width: number; height: number } } | null
  usage_count:   number
  created_by?:   { full_name: string }
  status?:       string
  updated_at?:   string
}

interface TemplateCardProps {
  template:   Template
  onUse:      (t: Template) => void
  onPreview?: (t: Template) => void
}

/* ─── Preview backgrounds by template type ──────────────────────────────── */
const GRADIENT_BY_TYPE: Record<string, string> = {
  news_image:  'linear-gradient(145deg, #0E0A02 0%, #1C1405 60%, #0E0A02 100%)',
  social_post: 'linear-gradient(145deg, #020E16 0%, #041828 60%, #020E16 100%)',
  video:       'linear-gradient(145deg, #0A0212 0%, #120420 60%, #0A0212 100%)',
}

/* ─── SVG patterns ──────────────────────────────────────────────────────── */
const PATTERN_BY_TYPE: Record<string, React.ReactNode> = {
  news_image: (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 280 176" fill="none" preserveAspectRatio="xMidYMid slice">
      <rect x="20" y="20" width="240" height="10" rx="3" fill="var(--accent)" opacity="0.18"/>
      <rect x="20" y="38" width="160" height="5" rx="2" fill="var(--accent)" opacity="0.10"/>
      <rect x="20" y="50" width="200" height="5" rx="2" fill="var(--accent)" opacity="0.07"/>
      <rect x="20" y="70" width="240" height="80" rx="6" fill="var(--accent)" opacity="0.04"/>
      <rect x="20" y="70" width="240" height="80" rx="6" stroke="var(--accent)" strokeWidth="0.5" opacity="0.12"/>
      <text x="140" y="116" textAnchor="middle" fill="var(--accent)" fontSize="11" opacity="0.28" fontWeight="700" letterSpacing="3">ᴺᴱᵂˢ</text>
      <line x1="20" y1="162" x2="260" y2="162" stroke="var(--accent)" strokeWidth="1.5" opacity="0.25"/>
    </svg>
  ),
  social_post: (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 280 176" fill="none" preserveAspectRatio="xMidYMid slice">
      <rect x="30" y="14" width="220" height="148" rx="12" fill="var(--text-secondary)" opacity="0.04" stroke="var(--text-secondary)" strokeWidth="0.5" strokeOpacity="0.15"/>
      <circle cx="140" cy="74" r="28" fill="var(--text-secondary)" opacity="0.08" stroke="var(--text-secondary)" strokeWidth="0.5" strokeOpacity="0.20"/>
      <rect x="70" y="114" width="140" height="7" rx="3.5" fill="var(--text-secondary)" opacity="0.14"/>
      <rect x="95" y="126" width="90" height="5" rx="2.5" fill="var(--text-secondary)" opacity="0.09"/>
    </svg>
  ),
  video: (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 280 176" fill="none" preserveAspectRatio="xMidYMid slice">
      <rect x="14" y="14" width="252" height="148" rx="8" fill="var(--text-muted)" opacity="0.04" stroke="var(--text-muted)" strokeWidth="0.5" strokeOpacity="0.14"/>
      <polygon points="118,62 118,114 172,88" fill="var(--text-muted)" opacity="0.18"/>
      <circle cx="140" cy="88" r="36" stroke="var(--text-muted)" strokeWidth="0.75" opacity="0.14"/>
      <rect x="14" y="146" width="252" height="16" rx="4" fill="var(--text-muted)" opacity="0.07"/>
      <rect x="14" y="146" width="126" height="16" rx="4" fill="var(--text-muted)" opacity="0.10"/>
    </svg>
  ),
}

/* ─── Badge variant map ─────────────────────────────────────────────────── */
const badgeVariantMap: Record<string, 'gold' | 'blue' | 'purple'> = {
  news_image:  'gold',
  social_post: 'blue',
  video:       'purple',
}

/* ─── Status pill ───────────────────────────────────────────────────────── */
function StatusPill({ status }: { status: string }) {
  const { t } = useTranslation()
  const map: Record<string, { cls: string; label: string }> = {
    draft:          { cls: 'status-pill-draft',     label: t('pub_status_draft')      },
    pending_review: { cls: 'status-pill-pending',   label: t('pub_status_pending')    },
    published:      { cls: 'status-pill-published', label: t('pub_status_published')  },
    archived:       { cls: 'status-pill-draft',     label: 'Archived'                 },
  }
  const cfg = map[status] ?? map.draft
  return <span className={`status-pill ${cfg.cls}`}>{cfg.label}</span>
}

type CtxState = { x: number; y: number } | null

export function TemplateCard({ template, onUse, onPreview }: TemplateCardProps) {
  const router = useRouter()
  const { t }  = useTranslation()
  const [user, setUser] = useState<ReturnType<typeof getUser>>(null)
  const [ctx,  setCtx]  = useState<CtxState>(null)

  useEffect(() => { setUser(getUser()) }, [])

  const canEdit = user?.role === 'designer' || user?.role === 'admin'
  const bg      = GRADIENT_BY_TYPE[template.template_type] ?? GRADIENT_BY_TYPE.news_image
  const pattern = PATTERN_BY_TYPE[template.template_type]
  const showStatus = template.status && template.status !== 'published'
  // A real thumbnail wins; otherwise render a live mini-preview from the saved
  // canvas data; only if neither exists do we fall back to the type pattern.
  const hasLivePreview =
    !template.thumbnail &&
    !!template.template_data?.canvas?.width &&
    !!(template.template_data?.elements?.length)

  // Video templates live in the dedicated video editor; image/social use the
  // Konva editor at /editor.
  const editorHref =
    template.template_type === 'video'
      ? `/video-editor?template=${template.id}`
      : `/editor?template=${template.id}&type=${template.template_type}&name=${encodeURIComponent(template.title)}`

  function buildItems(): ContextMenuItem[] {
    const items: ContextMenuItem[] = [
      {
        type: 'action',
        label: t('ctx_use_tmpl'),
        icon: <Play className="h-3.5 w-3.5" />,
        onClick: () => onUse(template),
      },
    ]
    if (canEdit) {
      items.push({ type: 'divider' })
      items.push({
        type: 'action',
        label: t('ctx_open_editor'),
        icon: <Pencil className="h-3.5 w-3.5" />,
        onClick: () => router.push(editorHref),
      })
    }
    if (onPreview) {
      items.push({ type: 'divider' })
      items.push({
        type: 'action',
        label: t('vid_preview'),
        icon: <Eye className="h-3.5 w-3.5" />,
        onClick: () => onPreview(template),
      })
    }
    return items
  }

  return (
    <>
      <motion.div
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
        className="template-card"
        onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY }) }}
      >
        {/* ── Preview area ─────────────────────────────────────────────── */}
        <div className="relative overflow-hidden" style={{ height: 128 }}>
          <div className="tpl-preview absolute inset-0" style={{ background: bg }}>
          {template.thumbnail ? (
            <img
              src={template.thumbnail}
              alt={template.title}
              className="w-full h-full object-cover"
            />
          ) : hasLivePreview ? (
            <TemplateThumbnail data={template.template_data} />
          ) : (
            pattern
          )}
          </div>

          {/* Futuristic HUD scan line + corner brackets (hover) */}
          <span className="card-scan" aria-hidden="true" />
          <span className="hud-corner top-2 left-2 !border-t-2 !border-l-2 rounded-tl-md" aria-hidden="true" />
          <span className="hud-corner top-2 right-2 !border-t-2 !border-r-2 rounded-tr-md" aria-hidden="true" />
          <span className="hud-corner bottom-2 left-2 !border-b-2 !border-l-2 rounded-bl-md" aria-hidden="true" />
          <span className="hud-corner bottom-2 right-2 !border-b-2 !border-r-2 rounded-br-md" aria-hidden="true" />

          {/* Status pill — top right, only when not published */}
          {showStatus && (
            <div className="absolute top-2.5 right-2.5 z-10">
              <StatusPill status={template.status!} />
            </div>
          )}

          {/* Accent line for news */}
          {template.template_type === 'news_image' && !template.thumbnail && !hasLivePreview && (
            <div className="absolute bottom-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent opacity-30" />
          )}

          {/* Hover overlay */}
          <div className="template-card-overlay">
            <Button variant="accent" size="sm" onClick={() => onUse(template)}>
              <Play className="h-3.5 w-3.5" />
              {t('ed_use_tmpl')}
            </Button>
            {canEdit && (
              <Button
                variant="ghost"
                size="sm"
                className="text-[var(--text-primary)]/75 hover:text-[var(--text-primary)] hover:bg-[rgba(var(--fg-rgb),0.10)]"
                onClick={() => router.push(editorHref)}
              >
                <Pencil className="h-3.5 w-3.5" />
                {t('edit')}
              </Button>
            )}
            {onPreview && (
              <Button
                variant="ghost"
                size="sm"
                className="text-[var(--text-primary)]/75 hover:text-[var(--text-primary)] hover:bg-[rgba(var(--fg-rgb),0.10)]"
                onClick={() => onPreview(template)}
              >
                <Eye className="h-3.5 w-3.5" />
                {t('vid_preview')}
              </Button>
            )}
          </div>
        </div>

        {/* ── Info area ────────────────────────────────────────────────── */}
        <div className="px-3 pt-2.5 pb-2.5">
          {/* Title + type badge */}
          <div className="flex items-start gap-2 mb-1.5">
            <h3 className="flex-1 text-[13px] font-medium text-[var(--text-primary)] leading-snug truncate">
              {template.title}
            </h3>
            <Badge variant={badgeVariantMap[template.template_type] ?? 'gold'} className="shrink-0 mt-px">
              {templateTypeLabel(template.template_type)}
            </Badge>
          </div>

          {/* Description */}
          {template.description && (
            <p className="text-[11px] text-[var(--text-muted)] line-clamp-1 leading-relaxed mb-2">
              {template.description}
            </p>
          )}

          {/* Admin note to the designer */}
          {template.review_note && (
            <div className="flex items-start gap-1.5 mb-3 px-2 py-1.5 rounded-lg bg-[var(--accent-dim)] border border-[rgba(var(--accent-rgb),0.3)]">
              <MessageSquare className="h-3 w-3 text-[var(--accent)] shrink-0 mt-0.5" />
              <p dir="auto" style={{ unicodeBidi: 'plaintext' }} className="text-[11px] text-[var(--accent)] leading-snug line-clamp-3">
                {template.review_note}
              </p>
            </div>
          )}

          {/* Meta row */}
          <div className="flex items-center gap-3 pt-2 border-t border-[var(--border-subtle)]">
            <span className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
              <Star className="h-3 w-3 opacity-70" />
              {template.usage_count}
            </span>

            <div className="flex-1" />

            {template.updated_at && (
              <span className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                <Clock className="h-2.5 w-2.5 opacity-60" />
                {formatRelative(template.updated_at)}
              </span>
            )}

            {template.created_by && !template.updated_at && (
              <span className="text-[10px] text-[var(--text-muted)] truncate max-w-[100px]">
                {template.created_by.full_name}
              </span>
            )}
          </div>
        </div>
      </motion.div>

      {ctx && (
        <ContextMenu
          x={ctx.x}
          y={ctx.y}
          items={buildItems()}
          onClose={() => setCtx(null)}
        />
      )}
    </>
  )
}
