'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import {
  Sparkles, Copy, Check, X, Newspaper, AlignLeft,
  Send, BarChart2, ShieldCheck, RotateCcw, Loader2,
  GitCompare, Crown, Cpu, Zap, Brain, ChevronDown,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { getUser } from '@/lib/auth'
import { editorialApi, ChatMessage, EditorialModel } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

/* ─── Types ──────────────────────────────────────────────────────────────── */
type Locale      = 'fr' | 'ar'
type Command     = 'analyze' | 'fact_check' | 'suggest' | 'compare' | null
type ChatApiMode = 'chat' | 'analyze' | 'fact_check'

interface Suggestions {
  suggested_articles: string[]
  suggested_titles:   string[]
}
interface CompareResult {
  model_id: string
  label:    string
  reply:    string | null
  error:    string | null
}
interface Message {
  id:             string
  role:           'user' | 'assistant'
  content:        string
  kind:           'text' | 'suggest' | 'compare'
  suggestions?:   Suggestions
  compareResults?: CompareResult[]
  isLoading?:     boolean
}

/* ─── Strings ────────────────────────────────────────────────────────────── */
const S = {
  fr: {
    title:           'Assistant Éditorial IA',
    subtitle:        'ollamafreeapi · Rédacteurs uniquement',
    placeholder:     'Message… (/ pour les commandes)',
    send:            'Envoyer',
    clear:           'Nouveau fil',
    you:             'Vous',
    assistant:       'Assistant',
    copy:            'Copier',
    copied:          'Copié',
    fast:            'Rapide',
    think:           'Précis',
    selectModel:     'Modèle',
    loadingModels:   'Chargement…',
    chatLoading:     'Réflexion…',
    comparing:       'Comparaison en cours…',
    generating:      'Génération en cours…',
    errGeneric:      'Erreur de l\'assistant IA. Réessayez.',
    errChatEmpty:    'Veuillez écrire un message.',
    errSelectModels: 'Sélectionnez au moins 2 modèles.',
    injectionWarning:'⚠️ Contenu suspect détecté (injection de prompt). Contenu bloqué.',
    pickBest:        'Choisir comme meilleure réponse',
    best:            'Meilleure',
    selectModels:    'Modèles (min 2, max 6)',
    headlines:       'Titres',
    articles:        'Versions',
    version:         'Version',
    headline:        'Titre',
    cmdLabel:        'Commandes',
    welcome:         'Bonjour ! Je suis votre assistant éditorial IA. Tapez un message ou / pour voir les commandes disponibles.',
    cmdAnalyze:   { label: 'Analyser',   desc: 'Angle, structure et équilibre des sources',        trigger: '/analyze'    },
    cmdFactCheck: { label: 'Fact-check', desc: 'Identifier les affirmations à vérifier',            trigger: '/fact-check'  },
    cmdSuggest:   { label: 'Suggérer',   desc: 'Générer des titres et des versions améliorées',     trigger: '/suggest'     },
    cmdCompare:   { label: 'Comparer',   desc: 'Comparer les réponses de plusieurs modèles IA',     trigger: '/compare'     },
  },
  ar: {
    title:           'المساعد التحريري الذكي',
    subtitle:        'ollamafreeapi · للمحررين فقط',
    placeholder:     'رسالة… (/ للأوامر)',
    send:            'إرسال',
    clear:           'محادثة جديدة',
    you:             'أنت',
    assistant:       'المساعد',
    copy:            'نسخ',
    copied:          'تم النسخ',
    fast:            'سريع',
    think:           'دقيق',
    selectModel:     'النموذج',
    loadingModels:   'تحميل…',
    chatLoading:     'جارٍ التفكير…',
    comparing:       'جارٍ المقارنة…',
    generating:      'جارٍ التوليد…',
    errGeneric:      'واجه المساعد خطأً. حاول مرة أخرى.',
    errChatEmpty:    'الرجاء كتابة رسالة.',
    errSelectModels: 'اختر نموذجين على الأقل.',
    injectionWarning:'⚠️ المحتوى يحتوي على تعليمات مشبوهة. تم الحظر.',
    pickBest:        'اختر كأفضل إجابة',
    best:            'الأفضل',
    selectModels:    'النماذج (2 إلى 6)',
    headlines:       'العناوين',
    articles:        'النسخ',
    version:         'النسخة',
    headline:        'العنوان',
    cmdLabel:        'الأوامر',
    welcome:         'مرحباً! أنا مساعدك التحريري. اكتب رسالة أو / لعرض الأوامر المتاحة.',
    cmdAnalyze:   { label: 'تحليل',   desc: 'الزاوية الإخبارية والهيكل وتوازن المصادر',    trigger: '/تحليل'   },
    cmdFactCheck: { label: 'تحقق',    desc: 'رصد الادعاءات التي تحتاج تحققاً',              trigger: '/تحقق'    },
    cmdSuggest:   { label: 'اقتراح',  desc: 'توليد عناوين ونسخ محسّنة من المسودة',          trigger: '/اقتراح'  },
    cmdCompare:   { label: 'مقارنة',  desc: 'مقارنة ردود عدة نماذج ذكاء اصطناعي',          trigger: '/مقارنة'  },
  },
} as const

/* ─── Command definitions ────────────────────────────────────────────────── */
const COMMANDS: {
  cmd:     Exclude<Command, null>
  icon:    React.ElementType
  descKey: 'cmdAnalyze' | 'cmdFactCheck' | 'cmdSuggest' | 'cmdCompare'
}[] = [
  { cmd: 'analyze',    icon: BarChart2,   descKey: 'cmdAnalyze'   },
  { cmd: 'fact_check', icon: ShieldCheck, descKey: 'cmdFactCheck' },
  { cmd: 'suggest',    icon: Sparkles,    descKey: 'cmdSuggest'   },
  { cmd: 'compare',    icon: GitCompare,  descKey: 'cmdCompare'   },
]

// All trigger strings → Command value
const CMD_MAP: Record<string, Exclude<Command, null>> = {
  '/analyze': 'analyze', '/analyser': 'analyze', '/تحليل': 'analyze',
  '/fact-check': 'fact_check', '/تحقق': 'fact_check',
  '/suggest': 'suggest', '/اقتراح': 'suggest',
  '/compare': 'compare', '/comparer': 'compare', '/مقارنة': 'compare',
}

const FAMILY_COLOR: Record<string, string> = {
  deepseek: 'text-[var(--text-secondary)]', mistral: 'text-[var(--text-secondary)]',
  llama:    'text-orange-400', gemma: 'text-[var(--text-primary)]', qwen: 'text-[var(--text-secondary)]',
}

const MAX_COMPARE = 6
const hasArabic    = (t: string) => /[؀-ۿ]/.test(t)
const looksInjected = (r: string) =>
  /[一-鿿]/.test(r) ||
  /mergeTargetedRegionalPolicy|streamArticlesOnYt|iframe excluded/i.test(r) ||
  r.includes('[INJECTION DETECTED]')

let _mid = 0
const nextId = () => String(++_mid)

/* ─── CopyButton ─────────────────────────────────────────────────────────── */
function CopyButton({ text, locale }: { text: string; locale: Locale }) {
  const [ok, setOk] = useState(false)
  const s = S[locale]
  return (
    <button
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 2000) }
        catch { /* denied */ }
      }}
      className={cn(
        'flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md transition-all shrink-0',
        ok
          ? 'bg-[var(--success)]/15 text-[var(--success)]'
          : 'bg-[var(--bg-3)] text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-4)] border border-[var(--border-default)]',
      )}
    >
      {ok ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {ok ? s.copied : s.copy}
    </button>
  )
}

/* ─── ThinkToggle ────────────────────────────────────────────────────────── */
function ThinkToggle({ think, onToggle, locale }: { think: boolean; onToggle: () => void; locale: Locale }) {
  const s = S[locale]
  return (
    <div dir="ltr" className="flex items-center rounded-lg border border-[var(--border-default)] overflow-hidden text-xs shrink-0">
      <button
        onClick={() => think && onToggle()}
        className={cn(
          'flex items-center gap-1 px-2.5 py-1.5 transition-colors',
          !think ? 'bg-[var(--accent-dim)] text-[var(--accent)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]',
        )}
      >
        <Zap className="h-3 w-3" />{s.fast}
      </button>
      <button
        onClick={() => !think && onToggle()}
        className={cn(
          'flex items-center gap-1 px-2.5 py-1.5 border-l border-[var(--border-default)] transition-colors',
          think ? 'bg-[var(--accent-dim)] text-[var(--accent)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]',
        )}
      >
        <Brain className="h-3 w-3" />{s.think}
      </button>
    </div>
  )
}

/* ─── ModelSelector ──────────────────────────────────────────────────────── */
function ModelSelector({ models, selected, onSelect, locale, loading }: {
  models: EditorialModel[]; selected: string; onSelect: (id: string) => void
  locale: Locale; loading: boolean
}) {
  const s       = S[locale]
  const [open, setOpen] = useState(false)
  const current = models.find(m => m.id === selected) ?? models[0]
  const family  = current?.family ?? ''

  return (
    <div className="relative">
      <button
        dir="ltr"
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border bg-[var(--bg-2)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-active)] hover:text-[var(--text-primary)] transition-all"
      >
        <Cpu className={cn('h-3 w-3 shrink-0', FAMILY_COLOR[family] ?? 'text-[var(--text-muted)]')} />
        <span className="max-w-[120px] truncate">{loading ? s.loadingModels : (current?.label ?? s.selectModel)}</span>
        <ChevronDown className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div dir="ltr" className="absolute z-20 top-full mt-1 w-52 rounded-xl border border-[var(--border-default)] bg-[var(--bg-2)] shadow-elevated overflow-hidden">
            {models.map(m => (
              <button
                key={m.id}
                onClick={() => { onSelect(m.id); setOpen(false) }}
                className={cn(
                  'w-full flex items-center gap-2 px-3 py-2 text-xs text-left transition-colors',
                  selected === m.id ? 'bg-[var(--accent-dim)] text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-3)]',
                )}
              >
                <Cpu className={cn('h-3 w-3 shrink-0', FAMILY_COLOR[m.family] ?? 'text-[var(--text-muted)]')} />
                <span className="truncate">{m.label}</span>
                {selected === m.id && <Check className="h-3 w-3 ml-auto shrink-0" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

/* ─── Slash command dropdown ─────────────────────────────────────────────── */
function CommandDropdown({ locale, onSelect }: {
  locale: Locale
  onSelect: (cmd: Exclude<Command, null>) => void
}) {
  const s    = S[locale]
  const isAr = locale === 'ar'
  return (
    <div
      className={cn(
        'absolute bottom-full mb-2 z-30 w-80 rounded-xl border border-[var(--border-default)]',
        'bg-[var(--bg-2)] shadow-elevated overflow-hidden',
        isAr ? 'right-0' : 'left-0',
      )}
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="px-3 py-2 border-b border-[var(--border-subtle)]">
        <p className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">{s.cmdLabel}</p>
      </div>
      {COMMANDS.map(({ cmd, icon: Icon, descKey }) => {
        const info = s[descKey] as { label: string; desc: string; trigger: string }
        return (
          <button
            key={cmd}
            onClick={() => onSelect(cmd)}
            className="w-full flex items-start gap-3 px-3 py-2.5 text-left hover:bg-[var(--bg-3)] transition-colors group"
          >
            <div className="h-7 w-7 rounded-lg bg-[var(--bg-3)] border border-[var(--border-default)] flex items-center justify-center shrink-0 mt-0.5 group-hover:border-[var(--border-active)]">
              <Icon className="h-3.5 w-3.5 text-[var(--accent)]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-[var(--text-primary)]">{info.label}</span>
                <code className="text-[10px] text-[var(--text-muted)] bg-[var(--bg-4)] px-1.5 py-0.5 rounded font-mono">{info.trigger}</code>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">{info.desc}</p>
            </div>
          </button>
        )
      })}
    </div>
  )
}

/* ─── Command badge ──────────────────────────────────────────────────────── */
function CommandBadge({ cmd, locale, onClear }: {
  cmd: Exclude<Command, null>; locale: Locale; onClear: () => void
}) {
  const meta = COMMANDS.find(c => c.cmd === cmd)
  if (!meta) return null
  const Icon  = meta.icon
  const info  = S[locale][meta.descKey] as { label: string; trigger: string }
  return (
    <div dir="ltr" className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-[var(--accent-dim)] border border-[var(--border-active)] text-[var(--accent)] shrink-0">
      <Icon className="h-3 w-3" />
      <span className="font-mono font-semibold">{info.trigger}</span>
      <span className="text-[var(--text-muted)]">·</span>
      <span>{info.label}</span>
      <button onClick={onClear} className="ml-0.5 text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors">
        <X className="h-3 w-3" />
      </button>
    </div>
  )
}

/* ─── Compare model chips ────────────────────────────────────────────────── */
function CompareModelChips({ models, loading, selected, onToggle, locale }: {
  models: EditorialModel[]; loading: boolean
  selected: Set<string>; onToggle: (id: string) => void; locale: Locale
}) {
  const s = S[locale]
  if (loading) return (
    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
      <Loader2 className="h-3.5 w-3.5 animate-spin" />{s.loadingModels}
    </div>
  )
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider shrink-0">{s.selectModels}</span>
      {models.map(m => {
        const checked  = selected.has(m.id)
        const disabled = !checked && selected.size >= MAX_COMPARE
        return (
          <button
            key={m.id}
            onClick={() => onToggle(m.id)}
            disabled={disabled}
            className={cn(
              'flex items-center gap-1.5 text-xs px-2 py-1 rounded-lg border transition-all',
              checked
                ? 'bg-[var(--accent-dim)] border-[var(--border-active)] text-[var(--accent)]'
                : disabled
                  ? 'opacity-40 cursor-not-allowed bg-[var(--bg-2)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                  : 'bg-[var(--bg-2)] border-[var(--border-default)] text-[var(--text-muted)] hover:border-[var(--border-active)]',
            )}
          >
            <Cpu className={cn('h-3 w-3', FAMILY_COLOR[m.family] ?? 'text-[var(--text-muted)]')} />
            {m.label}
            {checked && <Check className="h-3 w-3" />}
          </button>
        )
      })}
      {selected.size > 0 && (
        <span className={cn(
          'text-[10px] font-semibold tabular-nums shrink-0',
          selected.size >= MAX_COMPARE ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]',
        )}>
          {selected.size}/{MAX_COMPARE}
        </span>
      )}
    </div>
  )
}

/* ─── Suggest result card (inline) ──────────────────────────────────────── */
function SuggestResultCard({ suggestions, locale }: { suggestions: Suggestions; locale: Locale }) {
  const s     = S[locale]
  const isRTL = locale === 'ar'
  const [tab, setTab] = useState<'headlines' | 'articles'>('headlines')

  return (
    <div className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-2)] overflow-hidden">
      <div className="flex border-b border-[var(--border-subtle)]">
        {(['headlines', 'articles'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 text-xs py-2 border-b-2 transition-colors',
              tab === t
                ? 'border-[var(--accent)] text-[var(--text-primary)] font-semibold'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]',
            )}
          >
            {t === 'headlines' ? <Newspaper className="h-3.5 w-3.5" /> : <AlignLeft className="h-3.5 w-3.5" />}
            {t === 'headlines' ? s.headlines : s.articles}
          </button>
        ))}
      </div>
      <div className="p-3 space-y-2" dir={isRTL ? 'rtl' : 'ltr'}>
        {tab === 'headlines' && suggestions.suggested_titles.map((t, i) => (
          <div key={i} className={cn(
            'rounded-lg border px-3 py-2 flex items-start justify-between gap-3',
            i === 0 ? 'bg-[var(--accent-dim)] border-[var(--border-active)]' : 'bg-[var(--bg-3)] border-[var(--border-default)]',
          )}>
            <div className="flex items-start gap-2 min-w-0 flex-1" dir={hasArabic(t) ? 'rtl' : 'ltr'}>
              <span className={cn('text-[10px] font-bold uppercase tracking-widest shrink-0 mt-0.5',
                i === 0 ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]')}>
                {s.headline} {i + 1}
              </span>
              <p className="text-sm font-semibold text-[var(--text-primary)] leading-snug">{t}</p>
            </div>
            <CopyButton text={t} locale={locale} />
          </div>
        ))}
        {tab === 'articles' && suggestions.suggested_articles.map((a, i) => (
          <div key={i} className={cn(
            'rounded-lg border overflow-hidden',
            i === 0 ? 'bg-[var(--accent-dim)] border-[var(--border-active)]' : 'bg-[var(--bg-3)] border-[var(--border-default)]',
          )}>
            <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-1">
              <span className={cn('text-[10px] font-bold uppercase tracking-widest',
                i === 0 ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]')}>
                {s.version} {i + 1}
              </span>
              <CopyButton text={a} locale={locale} />
            </div>
            <div className="h-px bg-[var(--border-subtle)] mx-3" />
            <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap px-3 py-2"
               dir={hasArabic(a) ? 'rtl' : 'ltr'}>{a}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ─── Compare result cards (inline) ─────────────────────────────────────── */
function CompareResultCards({ results, locale }: { results: CompareResult[]; locale: Locale }) {
  const s = S[locale]
  const [bestId, setBestId] = useState<string | null>(null)

  return (
    <div className="w-full space-y-2">
      <p className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
        {s.selectModel} · {results.length}
      </p>
      {results.map(r => {
        const isBest  = bestId === r.model_id
        const family  = r.model_id.split(':')[0].split('-')[0].toLowerCase()
        const content = r.reply ?? r.error ?? '—'
        const rtl     = hasArabic(content)

        return (
          <div
            key={r.model_id}
            className={cn(
              'rounded-xl border overflow-hidden transition-colors',
              isBest ? 'border-[var(--accent)] bg-[var(--accent-dim)]' : 'border-[var(--border-default)] bg-[var(--bg-2)]',
            )}
          >
            <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 min-w-0">
                <Cpu className={cn('h-3.5 w-3.5 shrink-0', FAMILY_COLOR[family] ?? 'text-[var(--text-muted)]')} />
                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{r.label}</span>
                {isBest && (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-[var(--accent)] bg-[var(--accent-dim)] px-1.5 py-0.5 rounded-full border border-[var(--border-active)]">
                    <Crown className="h-2.5 w-2.5" />{s.best}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {r.reply && <CopyButton text={r.reply} locale={locale} />}
                <button
                  onClick={() => setBestId(isBest ? null : r.model_id)}
                  title={s.pickBest}
                  className={cn(
                    'h-7 w-7 rounded-lg flex items-center justify-center transition-all',
                    isBest
                      ? 'bg-[var(--accent)] text-[var(--primary-foreground)]'
                      : 'bg-[var(--bg-3)] text-[var(--text-muted)] hover:text-[var(--accent)] border border-[var(--border-default)]',
                  )}
                >
                  <Crown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="px-3 py-3">
              {r.error && !r.reply ? (
                <p className="text-xs text-[var(--danger)] flex items-start gap-1.5">
                  <X className="h-3.5 w-3.5 mt-0.5 shrink-0" />{r.error}
                </p>
              ) : (
                <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap"
                   dir={rtl ? 'rtl' : 'ltr'}>
                  {content}
                </p>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ─── Message bubble ─────────────────────────────────────────────────────── */
function MessageBubble({ msg, locale }: { msg: Message; locale: Locale }) {
  const s      = S[locale]
  const isUser = msg.role === 'user'
  const isRTL  = locale === 'ar'
  const rtl    = hasArabic(msg.content)
  const isWarn = !isUser && msg.content.startsWith('⚠️')

  return (
    <div className={cn('flex gap-2.5 w-full', isUser ? (isRTL ? 'flex-row' : 'flex-row-reverse') : 'flex-row')}>
      <div className={cn(
        'h-6 w-6 rounded-full shrink-0 flex items-center justify-center mt-0.5',
        isUser ? 'bg-[var(--accent-dim)] border border-[var(--border-active)]'
               : 'bg-[var(--bg-3)] border border-[var(--border-default)]',
      )}>
        {isUser
          ? <span className="text-[9px] font-bold text-[var(--accent)]">{s.you.charAt(0)}</span>
          : <Sparkles className="h-3 w-3 text-[var(--accent)]" />}
      </div>

      <div className={cn(
        'flex flex-col gap-1',
        isUser ? (isRTL ? 'items-start max-w-[80%]' : 'items-end max-w-[80%]') : 'items-start w-full',
      )}>
        <span className="text-[10px] font-semibold text-[var(--text-muted)] px-1">
          {isUser ? s.you : s.assistant}
        </span>

        {/* Suggest result */}
        {msg.kind === 'suggest' && msg.suggestions && (
          <SuggestResultCard suggestions={msg.suggestions} locale={locale} />
        )}

        {/* Compare result */}
        {msg.kind === 'compare' && msg.compareResults && (
          <CompareResultCards results={msg.compareResults} locale={locale} />
        )}

        {/* Text bubble */}
        {msg.kind === 'text' && (
          <>
            <div
              className={cn(
                'rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed',
                isUser  ? 'bg-[var(--accent)] text-[var(--primary-foreground)] rounded-tr-sm'
                : isWarn ? 'bg-red-500/10 border border-red-500/30 text-red-300 rounded-tl-sm'
                :          'bg-[var(--bg-3)] border border-[var(--border-default)] text-[var(--text-primary)] rounded-tl-sm',
              )}
              dir={rtl ? 'rtl' : 'ltr'}
            >
              {msg.isLoading
                ? <span className="flex items-center gap-2 text-[var(--text-muted)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />{msg.content}
                  </span>
                : <p className="whitespace-pre-wrap">{msg.content}</p>}
            </div>
            {!isUser && !msg.isLoading && <CopyButton text={msg.content} locale={locale} />}
          </>
        )}
      </div>
    </div>
  )
}

/* ─── Unified chat panel ─────────────────────────────────────────────────── */
function UnifiedChatPanel({ locale, models, modelsLoading }: {
  locale: Locale; models: EditorialModel[]; modelsLoading: boolean
}) {
  const s     = S[locale]
  const isRTL = locale === 'ar'

  const welcome: Message = { id: 'welcome', role: 'assistant', content: s.welcome, kind: 'text' }

  const [messages,       setMessages]       = useState<Message[]>([welcome])
  const [input,          setInput]          = useState('')
  const [command,        setCommand]        = useState<Command>(null)
  const [showDropdown,   setShowDropdown]   = useState(false)
  const [selectedModels, setSelectedModels] = useState<Set<string>>(new Set())
  const [modelId,        setModelId]        = useState('')
  const [think,          setThink]          = useState(false)
  const [sending,        setSending]        = useState(false)
  const [error,          setError]          = useState<string | null>(null)

  const bottomRef   = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { if (!modelId && models.length) setModelId(models[0].id) }, [models, modelId])
  useEffect(() => {
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
  }, [messages])

  const clearCommand = () => { setCommand(null); setSelectedModels(new Set()); setError(null) }

  const activateCommand = (cmd: Exclude<Command, null>) => {
    setCommand(cmd)
    setShowDropdown(false)
    setInput('')
    setError(null)
    setTimeout(() => textareaRef.current?.focus(), 50)
  }

  const toggleModel = (id: string) =>
    setSelectedModels(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else if (next.size < MAX_COMPARE) next.add(id)
      return next
    })

  const handleInputChange = (val: string) => {
    setInput(val)
    if (error) setError(null)

    const trimmed = val.trimStart()
    if (trimmed === '/') { setShowDropdown(true); return }
    if (trimmed.startsWith('/')) {
      const word = trimmed.split(/\s/)[0]
      const detected = CMD_MAP[word] ?? CMD_MAP[word.toLowerCase()]
      if (detected) {
        setCommand(detected)
        const rest = trimmed.slice(word.length).trimStart()
        setInput(rest)
        setShowDropdown(false)
        return
      }
    }
    setShowDropdown(false)
  }

  const handleSend = useCallback(async () => {
    const text = input.trim()
    if (!text) { setError(s.errChatEmpty); return }
    if (command === 'compare' && selectedModels.size < 2) { setError(s.errSelectModels); return }

    setError(null)
    setShowDropdown(false)

    const userMsg: Message = { id: nextId(), role: 'user', content: text, kind: 'text' }
    const loadingText = command === 'compare' ? s.comparing
      : command === 'suggest' ? s.generating
      : s.chatLoading
    const loadingMsg: Message = { id: nextId(), role: 'assistant', content: loadingText, kind: 'text', isLoading: true }

    setMessages(prev => [...prev, userMsg, loadingMsg])
    setInput('')
    setSending(true)

    try {
      if (command === 'suggest') {
        const res = await editorialApi.suggest({ article_draft: text, model_id: modelId || undefined })
        setMessages(prev => [...prev.filter(m => !m.isLoading), {
          id: nextId(), role: 'assistant', content: '', kind: 'suggest',
          suggestions: res.data as Suggestions,
        }])

      } else if (command === 'compare') {
        const res = await editorialApi.compare({
          messages:  [{ role: 'user', content: text }],
          mode:      'chat',
          model_ids: Array.from(selectedModels),
          think,
        })
        setMessages(prev => [...prev.filter(m => !m.isLoading), {
          id: nextId(), role: 'assistant', content: '', kind: 'compare',
          compareResults: res.data.results,
        }])

      } else {
        const history: ChatMessage[] = messages
          .filter(m => !m.isLoading && m.kind === 'text')
          .map(({ role, content }) => ({ role, content }))
        history.push({ role: 'user', content: text })

        const apiMode: ChatApiMode = command === 'analyze' ? 'analyze'
          : command === 'fact_check' ? 'fact_check'
          : 'chat'

        const res   = await editorialApi.chat({ messages: history, mode: apiMode, model_id: modelId || undefined, think })
        const reply = res.data.reply ?? ''

        if (!reply) {
          setMessages(prev => prev.filter(m => !m.isLoading))
          setError(s.errGeneric)
          return
        }
        const content = looksInjected(reply) ? s.injectionWarning : reply
        setMessages(prev => [...prev.filter(m => !m.isLoading), {
          id: nextId(), role: 'assistant', content, kind: 'text',
        }])
      }
    } catch {
      setMessages(prev => prev.filter(m => !m.isLoading))
      setError(s.errGeneric)
    } finally { setSending(false) }
  }, [input, command, selectedModels, modelId, think, messages, s])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showDropdown && e.key === 'Escape') { setShowDropdown(false); return }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!sending) handleSend() }
  }

  const sendDisabled = sending || !input.trim() || (command === 'compare' && selectedModels.size < 2)

  return (
    <div className="flex flex-col h-full" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Top bar */}
      <div dir="ltr" className="shrink-0 flex items-center gap-2 px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-1)]">
        <ThinkToggle think={think} onToggle={() => setThink(v => !v)} locale={locale} />
        <div className="flex-1" />
        {command !== 'compare' && (
          <ModelSelector models={models} selected={modelId} onSelect={setModelId} locale={locale} loading={modelsLoading} />
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto scroll-thin px-4 py-4 flex flex-col gap-4">
        {messages.map(msg => <MessageBubble key={msg.id} msg={msg} locale={locale} />)}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className="shrink-0 border-t border-[var(--border-subtle)] px-4 py-3 space-y-2">

        {/* Compare model chips */}
        {command === 'compare' && (
          <CompareModelChips
            models={models} loading={modelsLoading}
            selected={selectedModels} onToggle={toggleModel} locale={locale}
          />
        )}

        {/* Command badge + error row */}
        {(command || error) && (
          <div className="flex items-center gap-2 flex-wrap">
            {command && <CommandBadge cmd={command} locale={locale} onClear={clearCommand} />}
            {error && (
              <p className="text-xs text-[var(--danger)] flex items-center gap-1.5">
                <X className="h-3 w-3 shrink-0" />{error}
              </p>
            )}
          </div>
        )}

        {/* Textarea row */}
        <div className="relative">
          {showDropdown && <CommandDropdown locale={locale} onSelect={activateCommand} />}

          <div dir="ltr" className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={e => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={s.placeholder}
              rows={1}
              dir={hasArabic(input) ? 'rtl' : 'ltr'}
              disabled={sending}
              className={cn(
                'flex-1 resize-none rounded-xl px-3.5 py-2.5 text-sm leading-relaxed',
                'bg-[var(--bg-2)] border border-[var(--border-default)] text-[var(--text-primary)]',
                'placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1',
                'focus:ring-[var(--accent)] focus:border-[var(--border-active)] transition-colors max-h-40',
              )}
              style={{ minHeight: '42px' }}
              onInput={e => {
                const t = e.currentTarget; t.style.height = 'auto'
                t.style.height = `${Math.min(t.scrollHeight, 160)}px`
              }}
            />
            <div className="flex flex-col gap-1.5 shrink-0">
              <button
                onClick={handleSend}
                disabled={sendDisabled}
                className="h-9 w-9 rounded-xl flex items-center justify-center bg-[var(--accent)] text-[var(--primary-foreground)] hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
              <button
                onClick={() => {
                  setMessages([welcome]); setError(null)
                  setCommand(null); setSelectedModels(new Set()); setInput('')
                }}
                disabled={sending}
                title={s.clear}
                className="h-9 w-9 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-3)] transition-all disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ─── Root component ─────────────────────────────────────────────────────── */
export function AIEditorialAssistant() {
  const { lang } = useTranslation()
  const [isEditor,      setIsEditor]      = useState(false)
  const [open,          setOpen]          = useState(false)
  const [models,        setModels]        = useState<EditorialModel[]>([])
  const [modelsLoading, setModelsLoading] = useState(false)

  useEffect(() => { setIsEditor(getUser()?.role === 'editor') }, [])

  useEffect(() => {
    if (!open) return
    setModelsLoading(true)
    editorialApi.models()
      .then(res => setModels(res.data.models ?? []))
      .catch(() => setModels([]))
      .finally(() => setModelsLoading(false))
  }, [open])

  const locale: Locale = lang === 'ar' ? 'ar' : 'fr'
  const s     = S[locale]
  const isRTL = locale === 'ar'

  if (!isEditor) return null

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={s.title}
        className={cn(
          'fixed bottom-6 right-6 z-40 h-14 w-14 rounded-full',
          'bg-[var(--bg-3)] border border-[var(--border-active)] flex items-center justify-center',
          'shadow-[0_0_24px_rgba(var(--accent-rgb),0.18)] hover:shadow-[0_0_36px_rgba(var(--accent-rgb),0.30)]',
          'hover:border-[var(--accent)] hover:scale-105 active:scale-95 transition-all duration-200 group',
        )}
      >
        <Sparkles className="h-6 w-6 text-[var(--accent)] group-hover:text-[var(--accent-hover)] transition-colors" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl w-full h-[85vh] flex flex-col p-0 gap-0">
          <DialogHeader className="px-5 pt-4 pb-3 shrink-0" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-[var(--accent-dim)] border border-[var(--border-active)] flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4 text-[var(--accent)]" />
              </div>
              <div>
                <DialogTitle className="text-base">{s.title}</DialogTitle>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">{s.subtitle}</p>
              </div>
            </div>
          </DialogHeader>

          <div className="flex-1 min-h-0 overflow-hidden">
            <UnifiedChatPanel locale={locale} models={models} modelsLoading={modelsLoading} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
