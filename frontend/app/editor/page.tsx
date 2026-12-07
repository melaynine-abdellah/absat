'use client'

import { Suspense } from 'react'
import { CraftStudio } from '@/components/studio/CraftStudio'

/** The photo studio: PhotoCraft, hosted (see CraftStudio). `?project=` / `?template=` open a saved .pcraft. */
export default function EditorPage() {
  return (
    <Suspense fallback={null}>
      <CraftStudio app="photocraft" />
    </Suspense>
  )
}
