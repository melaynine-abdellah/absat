'use client'

import dynamic from 'next/dynamic'
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import '@editor/editor-theme.css'
import { QueryProvider } from '@editor/components/query-provider'

// The editor is heavy and fully client-side (Remotion player + designcombo state
// engine), so it must not be server-rendered.
const Editor = dynamic(() => import('@editor/features/editor'), {
  ssr: false,
  loading: () => (
    <div className="ve-scope flex h-dvh items-center justify-center" style={{ background: '#07090f' }}>
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--primary)] border-t-transparent shadow-[0_0_24px_rgba(75,166,220,0.35)]" />
    </div>
  ),
})

const Toaster = dynamic(
  () => import('@editor/components/ui/sonner').then((m) => m.Toaster),
  { ssr: false }
)

function VideoEditorInner() {
  // ?template=<id> hydrates an existing (designer-created) video template so the
  // designer can keep editing it, or an editor can open it to produce a video.
  const templateId = useSearchParams().get('template')
  return <Editor templateId={templateId} />
}

export default function VideoEditorPage() {
  return (
    <QueryProvider>
      <div className="ve-scope dark" style={{ height: '100dvh', overflow: 'hidden' }}>
        <Suspense fallback={null}>
          <VideoEditorInner />
        </Suspense>
        <Toaster />
      </div>
    </QueryProvider>
  )
}
