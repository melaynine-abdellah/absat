'use client'

import type { ComponentType } from 'react'
import { AudioLines, Captions, Clapperboard, FileText, Languages, Send } from 'lucide-react'
import { useTranslation, type DictKey } from '@/lib/i18n'
import ShinyText from '@/components/ShinyText'

const FLOW_ITEMS: Array<{ icon: ComponentType<{ className?: string }>; label: DictKey }> = [
  { icon: FileText,     label: 'lp_flow_script' },
  { icon: AudioLines,   label: 'lp_flow_audio' },
  { icon: Captions,     label: 'lp_flow_caption' },
  { icon: Languages,    label: 'lp_flow_translate' },
  { icon: Clapperboard, label: 'lp_flow_shorts' },
  { icon: Send,         label: 'lp_flow_publish' },
]

const ROW_REPEATS = 4

function Row() {
  const { t } = useTranslation()

  return (
    <div className="flex items-center gap-12 pe-12 shrink-0" aria-hidden="true">
      {FLOW_ITEMS.map(({ icon: Icon, label }, i) => (
        <span key={`${label}-${i}`} className="flex items-center gap-2.5 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
          <Icon className="h-5 w-5 opacity-80" />
          <span className="text-lg font-extrabold tracking-tight">{t(label)}</span>
        </span>
      ))}
    </div>
  )
}

export function LogoMarquee() {
  const { t } = useTranslation()
  return (
    <section className="section-sm" style={{ paddingBlock: 'clamp(28px, 4vw, 48px)' }}>
      <div className="landing-shell">
        <div className="text-center mb-8">
          <ShinyText
            text={t('lp_trust_label')}
            className="text-xs font-semibold uppercase tracking-[0.16em]"
            color="var(--text-muted)"
            shineColor="var(--accent)"
            speed={4}
          />
        </div>
        <div className="marquee-mask">
          <div className="marquee-track">
            {Array.from({ length: ROW_REPEATS }, (_, i) => (
              <Row key={i} />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
