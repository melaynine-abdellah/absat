'use client'

import { useState, useRef, useEffect } from 'react'
import { Search, User, Layers, FolderOpen, Image as ImageIcon } from 'lucide-react'
import { adminApi } from '@/lib/api'
import { useTranslation } from '@/lib/i18n'
import { cn } from '@/lib/utils'

interface SearchResults {
  users: Array<{ id: number; full_name: string; email: string; role: string }>
  templates: Array<{ id: number; title: string; status: string; template_type: string }>
  projects: Array<{ id: number; title: string; status: string }>
  media_assets: Array<{ id: number; title: string; asset_type: string }>
}

export function AdminSearchWidget() {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResults | null>(null)
  const [open, setOpen] = useState(false)
  const [isMac, setIsMac] = useState(true)
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform))
  }, [])

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (!query.trim()) { setResults(null); return }
    const timeout = setTimeout(() => {
      adminApi.search(query.trim()).then((res) => setResults(res.data)).catch(() => setResults(null))
    }, 250)
    return () => clearTimeout(timeout)
  }, [query])

  const hasResults = results && (
    results.users.length || results.templates.length || results.projects.length || results.media_assets.length
  )

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder={t('adm_search_placeholder')}
          className="input-base text-xs h-8 py-0 pl-8 pr-12 w-56"
        />
        {!query && (
          <kbd className="absolute right-2 top-1/2 -translate-y-1/2 hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-3)] text-[10px] font-semibold text-[var(--text-muted)] leading-none">
            {isMac ? '⌘' : 'Ctrl'}K
          </kbd>
        )}
      </div>
      {open && query.trim() && (
        <div className="absolute right-0 mt-1.5 w-80 max-h-96 overflow-y-auto scroll-thin rounded-xl bg-[var(--bg-2)] border border-[var(--border-default)] shadow-elevated z-50 p-2">
          {!hasResults && (
            <p className="text-xs text-[var(--text-muted)] text-center py-6">{t('adm_search_no_results')}</p>
          )}
          {!!results?.users.length && (
            <div className="mb-2">
              {results.users.map((u) => (
                <div key={`u-${u.id}`} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-3)]">
                  <User className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[var(--text-primary)] truncate">{u.full_name}</p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">{u.email} · {u.role}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!!results?.templates.length && (
            <div className="mb-2">
              {results.templates.map((tmpl) => (
                <div key={`t-${tmpl.id}`} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-3)]">
                  <Layers className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[var(--text-primary)] truncate">{tmpl.title}</p>
                    <p className={cn('text-[11px] text-[var(--text-muted)] truncate')}>{tmpl.template_type} · {tmpl.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!!results?.projects.length && (
            <div className="mb-2">
              {results.projects.map((p) => (
                <div key={`p-${p.id}`} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-3)]">
                  <FolderOpen className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[var(--text-primary)] truncate">{p.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">{p.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          {!!results?.media_assets.length && (
            <div>
              {results.media_assets.map((m) => (
                <div key={`m-${m.id}`} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-3)]">
                  <ImageIcon className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[var(--text-primary)] truncate">{m.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">{m.asset_type}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
