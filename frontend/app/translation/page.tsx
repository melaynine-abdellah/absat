'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Languages, ArrowRight, Copy, CheckCircle2, Download,
  RotateCcw, ChevronRight, Loader2, Clock, AlertCircle, RefreshCw,
} from 'lucide-react'
import { AppShell } from '@/components/layout/AppShell'
import { TopBar } from '@/components/layout/TopBar'
import { Button } from '@/components/ui/button'
import { translationApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'

type Step = 'input' | 'processing' | 'review'

interface HistoryItem {
  id: number
  source_text: string
  translated_text: string
  source_language: string
  created_at: string
}

const LANG_OPTIONS = [
  { value: 'en', label: 'tr_lang_en' },
  { value: 'fr', label: 'tr_lang_fr' },
  { value: 'es', label: 'tr_lang_es' },
  { value: 'de', label: 'tr_lang_de' },
] as const

export default function TranslationPage() {
  const { t } = useTranslation()
  const [step,        setStep]        = useState<Step>('input')
  const [sourceText,  setSourceText]  = useState('')
  const [sourceLang,  setSourceLang]  = useState('en')
  const [translated,  setTranslated]  = useState('')
  const [editedAr,    setEditedAr]    = useState('')
  const [submitting,  setSubmitting]  = useState(false)
  const [copied,      setCopied]      = useState(false)
  const [charCount,   setCharCount]   = useState(0)
  const [error,       setError]       = useState('')
  const [history,     setHistory]     = useState<HistoryItem[]>([])

  useEffect(() => {
    translationApi.list().then((res) => {
      const jobs = res.data?.results ?? res.data ?? []
      setHistory(jobs.filter((j: HistoryItem & { status: string }) => j.status === 'completed').slice(0, 10))
    }).catch(() => {})

    const prefill = sessionStorage.getItem('mpp_translate_prefill')
    if (prefill) {
      sessionStorage.removeItem('mpp_translate_prefill')
      try {
        const { text, lang } = JSON.parse(prefill)
        if (text) {
          setSourceText(text)
          setCharCount(text.length)
          if (lang) setSourceLang(lang)
        }
      } catch { /* ignore malformed data */ }
    }
  }, [])

  async function handleTranslate() {
    if (!sourceText.trim()) return
    setSubmitting(true)
    setStep('processing')
    setError('')
    try {
      const res = await translationApi.create({
        source_text: sourceText,
        source_language: sourceLang,
      })
      const job = res.data
      if (job.status === 'failed') {
        setError(job.error_message || 'Translation failed. Please try again.')
        setStep('input')
        return
      }
      const result = job.translated_text || ''
      setTranslated(result)
      setEditedAr(result)
      setHistory(prev => [job, ...prev].slice(0, 10))
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(msg || 'Translation failed. Please try again.')
      setStep('input')
      return
    } finally {
      setSubmitting(false)
    }
    setTimeout(() => setStep('review'), 400)
  }

  function handleCopy() {
    navigator.clipboard.writeText(editedAr)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function handleExport() {
    const content = `Source (${sourceLang.toUpperCase()}):\n${sourceText}\n\nTranslation (AR):\n${editedAr}`
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'translation.txt'
    a.click()
  }

  return (
    <AppShell>
      <TopBar
        title={t('tl_title')}
        subtitle={t('tl_subtitle')}
        showSearch={false}
        actions={
          step === 'review' ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => { setStep('input'); setSourceText(''); setTranslated('') }}>
                <RotateCcw className="h-3.5 w-3.5" />
                {t('new_btn')}
              </Button>
              <Button variant="default" size="sm" onClick={handleCopy}>
                {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? t('copied') : t('copy')}
              </Button>
              <Button variant="accent" size="sm" onClick={handleExport}>
                <Download className="h-3.5 w-3.5" />
                {t('export')}
              </Button>
            </>
          ) : undefined
        }
      />

      <div className="flex-1 overflow-y-auto scroll-thin">
        <div className="px-6 py-6 max-w-6xl mx-auto">

          {/* Error banner */}
          {error && (
            <div className="mb-6 flex items-start gap-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {/* Step indicator */}
          <div className="flex items-center gap-2 mb-8">
            {(['input', 'processing', 'review'] as Step[]).map((s, i) => {
              const labels = [t('tl_step1'), t('tl_step2'), t('tl_step3')]
              const idx = ['input', 'processing', 'review'].indexOf(step)
              return (
                <div key={s} className="flex items-center gap-2">
                  <div className={`flex items-center gap-2 text-xs font-medium transition-colors ${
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

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <AnimatePresence mode="wait">

                {/* Step 1: Input */}
                {(step === 'input' || step === 'processing') && (
                  <motion.div key="input" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                    {/* Language selector */}
                    <div className="flex items-center gap-3 mb-4">
                      <div className="flex-1">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">{t('tl_src_lang')}</label>
                        <div className="flex flex-wrap gap-2">
                          {LANG_OPTIONS.map((lang) => (
                            <button
                              key={lang.value}
                              onClick={() => setSourceLang(lang.value)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                                sourceLang === lang.value
                                  ? 'border-[var(--accent)] bg-[var(--accent-dim)] text-[var(--accent)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-2)] text-[var(--text-secondary)] hover:border-[var(--border-default)]'
                              }`}
                            >
                              <span className="noir-mono text-[10px] opacity-70">{lang.value.toUpperCase()}</span>
                              {t(lang.label)}
                            </button>
                          ))}
                        </div>
                      </div>

                      <ArrowRight className="h-5 w-5 text-[var(--text-muted)] shrink-0 mt-5" />

                      <div className="shrink-0">
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">{t('tl_target')}</label>
                        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--accent)]/30 bg-[var(--accent-dim)] text-[var(--accent)] text-xs font-medium">
                          <span className="noir-mono text-[10px] opacity-70">AR</span> {t('tr_lang_ar')}
                        </div>
                      </div>
                    </div>

                    {/* Text input */}
                    <div className="surface !rounded-2xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
                        <span className="text-xs font-medium text-[var(--text-secondary)]">{t('tl_src_text')}</span>
                        <span className="text-[11px] text-[var(--text-muted)] tabular-nums">{charCount} / 5000</span>
                      </div>
                      <textarea
                        value={sourceText}
                        onChange={(e) => { setSourceText(e.target.value); setCharCount(e.target.value.length) }}
                        placeholder={t('tl_enter_text')}
                        className="w-full bg-transparent px-4 py-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] resize-none focus:outline-none leading-relaxed"
                        rows={10}
                        maxLength={5000}
                        disabled={step === 'processing'}
                      />
                      <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
                        <p className="text-[11px] text-[var(--text-muted)]">{t('tl_paste_hint')}</p>
                        <Button
                          variant="accent"
                          size="sm"
                          onClick={handleTranslate}
                          loading={submitting}
                          disabled={!sourceText.trim() || step === 'processing'}
                        >
                          {step === 'processing' ? (
                            <><Loader2 className="h-3.5 w-3.5 animate-spin" /> {t('tl_step2')}…</>
                          ) : (
                            <><Languages className="h-3.5 w-3.5" /> {t('translate')}</>
                          )}
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Step 3: Review side-by-side */}
                {step === 'review' && (
                  <motion.div key="review" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Original */}
                      <div className="surface !rounded-2xl flex flex-col h-[480px]">
                        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                            {t('tl_original')} · {LANG_OPTIONS.find(l => l.value === sourceLang)?.label}
                          </span>
                          <button
                            onClick={() => { setStep('input'); setError('') }}
                            className="flex items-center gap-1 text-[10px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
                          >
                            <RefreshCw className="h-3 w-3" />
                            {t('tl_edit_re')}
                          </button>
                        </div>
                        <div className="flex-1 overflow-y-auto scroll-thin px-4 py-4">
                          <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-wrap">{sourceText}</p>
                        </div>
                      </div>

                      {/* Arabic translation — editable */}
                      <div className="bg-[var(--bg-2)] border border-[var(--accent)]/20 rounded-2xl flex flex-col h-[480px]">
                        <div className="px-4 py-3 border-b border-[var(--accent)]/15 flex items-center justify-between shrink-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">{t('tl_translation')}</span>
                          <span className="text-[10px] text-[var(--text-muted)]">{t('tl_click_edit')}</span>
                        </div>
                        <textarea
                          value={editedAr}
                          onChange={(e) => setEditedAr(e.target.value)}
                          className="flex-1 w-full bg-transparent px-4 py-4 text-sm text-[var(--text-primary)] resize-none focus:outline-none leading-relaxed overflow-y-auto scroll-thin"
                          dir="rtl"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* History sidebar */}
            <div className="space-y-4">
              <div className="surface !rounded-2xl overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
                  <h3 className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">{t('tl_recent')}</h3>
                </div>
                <div className="divide-y divide-[var(--border-subtle)]">
                  {history.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-[var(--text-muted)]">{t('tl_no_history')}</p>
                  ) : history.map((item) => (
                    <div key={item.id} className="group relative hover:bg-[var(--bg-3)] transition-colors">
                      <button
                        onClick={() => {
                          setSourceText(item.source_text)
                          setTranslated(item.translated_text)
                          setEditedAr(item.translated_text)
                          setSourceLang(item.source_language)
                          setCharCount(item.source_text.length)
                          setError('')
                          setStep('review')
                        }}
                        className="w-full px-4 py-3 text-left"
                      >
                        <p className="text-xs text-[var(--text-primary)] truncate pr-16">{item.source_text}</p>
                        <p className="text-[11px] text-[var(--accent)] truncate mt-0.5" dir="rtl">{item.translated_text}</p>
                        <div className="flex items-center gap-1 mt-1.5 text-[10px] text-[var(--text-muted)]">
                          <Clock className="h-2.5 w-2.5" />
                          {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </button>
                      <button
                        onClick={() => {
                          setSourceText(item.source_text)
                          setSourceLang(item.source_language)
                          setCharCount(item.source_text.length)
                          setError('')
                          setStep('input')
                        }}
                        title={t('tl_retranslate')}
                        className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--bg-4,var(--bg-3))] border border-[var(--border-subtle)] text-[10px] text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)]/40"
                      >
                        <RefreshCw className="h-2.5 w-2.5" />
                        {t('tl_retranslate')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[var(--bg-2)] border border-[var(--border-subtle)] p-4">
                <p className="mb-2 flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]"><span aria-hidden="true" className="h-2 w-2 bg-[var(--accent)]" />{t('tl_tips')}</p>
                <ul className="space-y-1.5 text-[11px] text-[var(--text-secondary)]">
                  <li>{t('tl_tip1')}</li>
                  <li>{t('tl_tip2')}</li>
                  <li>{t('tl_tip3')}</li>
                  <li>{t('tl_tip4')}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  )
}

