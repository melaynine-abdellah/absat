'use client'

import { Suspense } from 'react'
import { CraftStudio } from '@/components/studio/CraftStudio'

/** The video studio: FilmCraft, hosted (see CraftStudio). `?project=` / `?template=` open a saved .fcproj. */
export default function VideoEditorPage() {
  return (
    <Suspense fallback={null}>
      <CraftStudio app="filmcraft" />
    </Suspense>
  )
}
