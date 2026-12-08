'use client'

import { useRef, useState, useCallback } from 'react'
import { UploadCloud, X, FileImage, FileVideo, FileAudio } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'

interface UploadedFile {
  name: string
  size: number
  type: string
  file: File
}

interface UploadZoneProps {
  accept?:    string
  multiple?:  boolean
  onChange?:  (files: File[]) => void
  className?: string
  label?:     string
}

function formatBytes(bytes: number) {
  if (bytes < 1024)       return `${bytes} B`
  if (bytes < 1024 ** 2)  return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`
}

function FileIcon({ type }: { type: string }) {
  if (type.startsWith('image/')) return <FileImage className="h-4 w-4 text-[var(--accent)]" />
  if (type.startsWith('video/')) return <FileVideo className="h-4 w-4 text-[var(--text-secondary)]" />
  if (type.startsWith('audio/')) return <FileAudio className="h-4 w-4 text-[var(--text-secondary)]" />
  return <FileImage className="h-4 w-4 text-[var(--text-muted)]" />
}

export function UploadZone({ accept, multiple, onChange, className, label }: UploadZoneProps) {
  const inputRef   = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [files, setFiles]       = useState<UploadedFile[]>([])

  const handleFiles = useCallback((newFiles: FileList | null) => {
    if (!newFiles) return
    const arr = Array.from(newFiles).map((f) => ({
      name: f.name,
      size: f.size,
      type: f.type,
      file: f,
    }))
    setFiles((prev) => (multiple ? [...prev, ...arr] : arr))
    onChange?.(arr.map((a) => a.file))
  }, [multiple, onChange])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    handleFiles(e.dataTransfer.files)
  }, [handleFiles])

  function removeFile(idx: number) {
    setFiles((prev) => {
      const next = prev.filter((_, i) => i !== idx)
      onChange?.(next.map((a) => a.file))
      return next
    })
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div
        className={cn('upload-zone', dragging && 'dragging')}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <div className={cn(
          'w-12 h-12 rounded-xl border-2 flex items-center justify-center transition-colors',
          dragging
            ? 'border-[var(--accent)] bg-[var(--accent-dim)]'
            : 'border-[var(--border-default)] bg-[var(--bg-3)]'
        )}>
          <UploadCloud className={cn('h-5 w-5', dragging ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]')} />
        </div>
        <div>
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {label ?? 'Drop files here or click to browse'}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {accept ?? 'Images, videos, audio files supported'}
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      <AnimatePresence>
        {files.map((f, i) => (
          <motion.div
            key={`${f.name}-${i}`}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-3)] border border-[var(--border-default)]"
          >
            <FileIcon type={f.type} />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-[var(--text-primary)] truncate">{f.name}</p>
              <p className="text-xs text-[var(--text-muted)]">{formatBytes(f.size)}</p>
            </div>
            <button
              onClick={() => removeFile(i)}
              className="h-6 w-6 flex items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-red-500/10 transition-colors shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
