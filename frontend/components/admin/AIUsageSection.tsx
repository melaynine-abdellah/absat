'use client'

import { useState, useEffect, useCallback } from 'react'
import { Sparkles, Mic, Languages, MessageSquare, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { Badge } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

interface TranscriptionEntry {
  id: number
  tool: 'transcription'
  title: string
  user: { id: number; full_name: string; email: string; role: string } | null
  status: string
  created_at: string
  language: string
  result_preview: string
}

interface TranslationEntry {
  id: number
  tool: 'translation'
  title: string
  user: { id: number; full_name: string; email: string; role: string } | null
  status: string
  created_at: string
  source_language: string
  target_language: string
  source_preview: string
  result_preview: string
}

interface EditorialEntry {
  id: number
  tool: 'editorial_assistant'
  action: string
  action_display: string
  user: { id: number; full_name: string; email: string; role: string } | null
  description: string
  created_at: string
}

interface AIUsageData {
  period_days: number
  summary: {
    total_transcriptions: number
    total_translations: number
    total_editorial_uses: number
  }
  transcription: TranscriptionEntry[]
  translation: TranslationEntry[]
  editorial: EditorialEntry[]
}

type ActiveTab = 'transcription' | 'translation' | 'editorial'

const STATUS_VARIANT: Record<string, 'red' | 'blue' | 'purple' | 'green' | 'gold'> = {
  pending:    'gold',
  processing: 'blue',
  completed:  'green',
  failed:     'red',
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

function ExpandableText({ text, maxLen = 120 }: { text: string; maxLen?: number }) {
  const [expanded, setExpanded] = useState(false)
  const proseStyle = { unicodeBidi: 'plaintext' as const, textAlign: 'start' as const }
  if (text.length <= maxLen) {
    return (
      <p dir="auto" style={proseStyle} className="text-xs text-[var(--text-muted)] leading-relaxed mt-1.5">
        {text}
      </p>
    )
  }
  return (
    <div className="mt-1.5">
      <p
        dir="auto"
        style={proseStyle}
        className={cn('text-xs text-[var(--text-muted)] leading-relaxed', !expanded && 'line-clamp-2')}
      >
        {text}
      </p>
      <button
        onClick={() => setExpanded(v => !v)}
        className="text-[10px] text-[var(--accent)] flex items-center gap-0.5 mt-1 hover:underline"
      >
        {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        {expanded ? 'Réduire' : 'Voir plus'}
      </button>
    </div>
  )
}

export function AIUsageSection() {
  const [data, setData]       = useState<AIUsageData | null>(null)
  const [days, setDays]       = useState(30)
  const [loading, setLoading] = useState(false)
  const [tab, setTab]         = useState<ActiveTab>('transcription')

  const load = useCallback(async (d: number) => {
    setLoading(true)
    try {
      const res = await adminApi.aiUsage(d)
      setData(res.data)
    } catch {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load(days) }, [days, load])

  const tabs: { id: ActiveTab; label: string; icon: React.ElementType; count: number }[] = data ? [
    { id: 'transcription', label: 'Transcriptions', icon: Mic,          count: data.summary.total_transcriptions },
    { id: 'translation',   label: 'Traductions',    icon: Languages,     count: data.summary.total_translations },
    { id: 'editorial',     label: 'Éditorial IA',   icon: Sparkles,      count: data.summary.total_editorial_uses },
  ] : []

  return (
    <Card className="flex flex-col gap-0 overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between pb-3 shrink-0">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          <CardTitle className="text-sm">Utilisation des outils IA</CardTitle>
        </div>
        <div className="flex items-center gap-2">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={cn(
                'text-[10px] px-2 py-0.5 rounded-full border transition-all',
                days === d
                  ? 'bg-[var(--accent)] text-[var(--primary-foreground)] border-[var(--accent)] font-bold'
                  : 'text-[var(--text-muted)] border-[var(--border-default)] hover:border-[var(--border-active)]',
              )}
            >
              {d}j
            </button>
          ))}
          <button
            onClick={() => load(days)}
            disabled={loading}
            className="h-6 w-6 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-3)] transition-all disabled:opacity-40"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          </button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4 p-4 pt-0">
        {/* Segmented tool selector (counts live on each segment — no duplicate KPI row) */}
        {data && (
          <>
            <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-[var(--bg-1)] border border-[var(--border-subtle)]">
              {tabs.map(({ id, label, icon: Icon, count }) => (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={cn(
                    'flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg transition-all duration-150',
                    tab === id
                      ? 'bg-[var(--bg-3)] text-[var(--text-primary)] shadow-sm ring-1 ring-[var(--border-default)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-2)]',
                  )}
                >
                  <Icon className={cn('h-4 w-4 shrink-0', tab === id && 'text-[var(--accent)]')} />
                  <span className="text-xs font-semibold truncate">{label}</span>
                  <span className={cn(
                    'text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md',
                    tab === id
                      ? 'bg-[var(--accent-dim)] text-[var(--accent)]'
                      : 'bg-[var(--bg-3)] text-[var(--text-muted)]',
                  )}>
                    {count}
                  </span>
                </button>
              ))}
            </div>

            <ScrollArea className="h-64">
              <div className="flex flex-col gap-2 pr-2">
                {tab === 'transcription' && data.transcription.map((item) => (
                  <div key={item.id} className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-1)] px-3 py-2.5 hover:border-[var(--border-active)] transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Mic className="h-3.5 w-3.5 text-[var(--text-secondary)] shrink-0" />
                        <span dir="auto" style={{ unicodeBidi: 'plaintext' }} className="text-xs font-semibold text-[var(--text-primary)] truncate">{item.title || `#${item.id}`}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.language && (
                          <span className="text-[10px] bg-[var(--bg-3)] text-[var(--text-muted)] px-1.5 py-0.5 rounded border border-[var(--border-default)]">
                            {item.language}
                          </span>
                        )}
                        <Badge variant={STATUS_VARIANT[item.status] ?? 'blue'} className="text-[10px]">
                          {item.status}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      {item.user && (
                        <span className="text-[10px] text-[var(--text-muted)]">{item.user.full_name}</span>
                      )}
                      <span className="text-[10px] text-[var(--text-muted)]">·</span>
                      <span className="text-[10px] text-[var(--text-muted)]">{formatDateTime(item.created_at)}</span>
                    </div>
                    {item.result_preview && (
                      <ExpandableText text={item.result_preview} />
                    )}
                  </div>
                ))}

                {tab === 'translation' && data.translation.map((item) => (
                  <div key={item.id} className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-1)] px-3 py-2.5 hover:border-[var(--border-active)] transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Languages className="h-3.5 w-3.5 text-[var(--text-secondary)] shrink-0" />
                        <span dir="auto" style={{ unicodeBidi: 'plaintext' }} className="text-xs font-semibold text-[var(--text-primary)] truncate">{item.title || `#${item.id}`}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] bg-[var(--bg-3)] text-[var(--text-muted)] px-1.5 py-0.5 rounded border border-[var(--border-default)]">
                          {item.source_language} → {item.target_language}
                        </span>
                        <Badge variant={STATUS_VARIANT[item.status] ?? 'blue'} className="text-[10px]">
                          {item.status}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      {item.user && (
                        <span className="text-[10px] text-[var(--text-muted)]">{item.user.full_name}</span>
                      )}
                      <span className="text-[10px] text-[var(--text-muted)]">·</span>
                      <span className="text-[10px] text-[var(--text-muted)]">{formatDateTime(item.created_at)}</span>
                    </div>
                    {item.result_preview && <ExpandableText text={item.result_preview} />}
                  </div>
                ))}

                {tab === 'editorial' && data.editorial.map((item) => (
                  <div key={item.id} className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-1)] px-3 py-2.5 hover:border-[var(--border-active)] transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {item.action === 'editorial_chat' ? (
                          <MessageSquare className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{item.action_display}</span>
                      </div>
                      <span className="text-[10px] text-[var(--text-muted)] shrink-0">{formatDateTime(item.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      {item.user && (
                        <span className="text-[10px] text-[var(--text-muted)]">{item.user.full_name}</span>
                      )}
                    </div>
                    {item.description && <ExpandableText text={item.description} />}
                  </div>
                ))}

                {/* Empty state */}
                {tab === 'transcription' && data.transcription.length === 0 && (
                  <div className="py-10 text-center">
                    <Mic className="h-7 w-7 text-[var(--text-muted)] mx-auto mb-2 opacity-30" />
                    <p className="text-xs text-[var(--text-muted)]">Aucune transcription sur cette période</p>
                  </div>
                )}
                {tab === 'translation' && data.translation.length === 0 && (
                  <div className="py-10 text-center">
                    <Languages className="h-7 w-7 text-[var(--text-muted)] mx-auto mb-2 opacity-30" />
                    <p className="text-xs text-[var(--text-muted)]">Aucune traduction sur cette période</p>
                  </div>
                )}
                {tab === 'editorial' && data.editorial.length === 0 && (
                  <div className="py-10 text-center">
                    <Sparkles className="h-7 w-7 text-[var(--text-muted)] mx-auto mb-2 opacity-30" />
                    <p className="text-xs text-[var(--text-muted)]">Aucune utilisation éditoriale sur cette période</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </>
        )}

        {loading && !data && (
          <div className="flex items-center justify-center py-12">
            <div className="h-8 w-8 rounded-full border-2 border-[var(--border-active)] border-t-[var(--accent)] animate-spin" />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
