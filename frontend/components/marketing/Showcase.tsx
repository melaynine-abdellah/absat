'use client'

import { motion } from 'framer-motion'
import { Check, Clapperboard, Scissors, AudioLines, Mic2, Languages, Mic, PenTool, Layers, ImageIcon } from 'lucide-react'
import { useTranslation, DictKey } from '@/lib/i18n'
import GlareHover from '@/components/GlareHover'

const ease = [0.22, 1, 0.36, 1] as const
type Icon = React.ComponentType<{ className?: string; style?: React.CSSProperties }>

const ROWS: Array<{ eyebrow: DictKey; title: DictKey; desc: DictKey; icons: [Icon, Icon, Icon] }> = [
  { eyebrow: 'lp_show_video_eyebrow',  title: 'lp_show_video_t',  desc: 'lp_show_video_d',  icons: [Clapperboard, Scissors, AudioLines] },
  { eyebrow: 'lp_show_audio_eyebrow',  title: 'lp_show_audio_t',  desc: 'lp_show_audio_d',  icons: [Mic2, Languages, Mic] },
  { eyebrow: 'lp_show_design_eyebrow', title: 'lp_show_design_t', desc: 'lp_show_design_d', icons: [PenTool, Layers, ImageIcon] },
]

const BULLETS: DictKey[] = ['lp_show_bullet1', 'lp_show_bullet2', 'lp_show_bullet3']

/** HUD corner bracket */
function Corner({ pos }: { pos: 'tl' | 'tr' | 'bl' | 'br' }) {
  const base: React.CSSProperties = { position: 'absolute', width: 18, height: 18, borderColor: 'rgba(var(--accent-rgb),0.5)' }
  const map: Record<string, React.CSSProperties> = {
    tl: { top: 14, left: 14, borderTop: '1.5px solid', borderLeft: '1.5px solid', borderTopLeftRadius: 6 },
    tr: { top: 14, right: 14, borderTop: '1.5px solid', borderRight: '1.5px solid', borderTopRightRadius: 6 },
    bl: { bottom: 14, left: 14, borderBottom: '1.5px solid', borderLeft: '1.5px solid', borderBottomLeftRadius: 6 },
    br: { bottom: 14, right: 14, borderBottom: '1.5px solid', borderRight: '1.5px solid', borderBottomRightRadius: 6 },
  }
  return <span aria-hidden="true" style={{ ...base, ...map[pos] }} />
}

function ShowcaseVisual({ icons }: { icons: [Icon, Icon, Icon] }) {
  const [A, B, C] = icons
  // Physical anchor points (percent) shared by the SVG connectors and the tiles
  const center = { x: 50, y: 50 }
  const sat1 = { x: 79, y: 21 }   // top-right
  const sat2 = { x: 21, y: 79 }   // bottom-left

  return (
    <GlareHover
      width="100%"
      height="auto"
      background="transparent"
      borderColor="transparent"
      borderRadius="28px"
      glareColor="#ffffff"
      glareOpacity={0.22}
      glareAngle={-40}
      glareSize={320}
      className="!block"
    >
      <div
        className="relative w-full overflow-hidden rounded-[28px]"
        style={{
          height: 'clamp(340px, 30vw, 460px)',
          background:
            'radial-gradient(130% 110% at 50% -10%, rgba(var(--accent-rgb),0.55) 0%, rgba(var(--accent-rgb),0.14) 32%, transparent 60%), linear-gradient(160deg, #0C1A28 0%, #060D15 100%)',
          border: '1px solid rgba(var(--accent-rgb),0.35)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 20px 60px rgba(var(--accent-rgb),0.30)',
        }}
      >
        {/* drifting aurora blob */}
        <motion.div
          aria-hidden="true"
          className="absolute rounded-full"
          style={{
            left: '20%', top: '18%', width: '70%', height: '70%',
            background: 'radial-gradient(circle, rgba(var(--accent-rgb),0.5) 0%, transparent 60%)',
            filter: 'blur(40px)',
          }}
          animate={{ x: ['-12%', '14%', '-12%'], y: ['-8%', '12%', '-8%'], opacity: [0.5, 0.85, 0.5] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* dotted tech grid, radially faded */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(rgba(var(--accent-rgb),0.35) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
            opacity: 0.4,
            maskImage: 'radial-gradient(70% 70% at 50% 50%, #000 30%, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(70% 70% at 50% 50%, #000 30%, transparent 75%)',
          }}
        />

        {/* breathing core glow */}
        <motion.div
          aria-hidden="true"
          className="absolute rounded-full"
          style={{
            left: '50%', top: '50%', width: '60%', height: '60%', translateX: '-50%', translateY: '-50%',
            background: 'radial-gradient(circle, rgba(var(--accent-rgb),0.45) 0%, transparent 65%)',
            filter: 'blur(18px)',
          }}
          animate={{ opacity: [0.45, 0.8, 0.45], scale: [0.92, 1.05, 0.92] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* rotating conic halo behind the core */}
        <motion.div
          aria-hidden="true"
          className="absolute rounded-full"
          style={{
            left: '50%', top: '50%', width: 190, height: 190, translateX: '-50%', translateY: '-50%',
            background: 'conic-gradient(from 0deg, transparent 0deg, rgba(var(--accent-rgb),0.55) 60deg, transparent 140deg, transparent 220deg, rgba(var(--accent-rgb),0.3) 290deg, transparent 360deg)',
            maskImage: 'radial-gradient(closest-side, transparent 64%, #000 66%, #000 78%, transparent 82%)',
            WebkitMaskImage: 'radial-gradient(closest-side, transparent 64%, #000 66%, #000 78%, transparent 82%)',
          }}
          animate={{ rotate: 360 }}
          transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
        />

        {/* energy connectors center → satellites */}
        <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          {[sat1, sat2].map((s, idx) => (
            <g key={idx}>
              <line
                x1={center.x} y1={center.y} x2={s.x} y2={s.y}
                stroke="rgba(var(--accent-rgb),0.28)" strokeWidth={0.5} vectorEffect="non-scaling-stroke"
              />
              <motion.line
                x1={center.x} y1={center.y} x2={s.x} y2={s.y}
                stroke="rgba(var(--accent-rgb),0.95)" strokeWidth={1} strokeLinecap="round"
                strokeDasharray="2 8" vectorEffect="non-scaling-stroke"
                animate={{ strokeDashoffset: [0, -20] }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'linear', delay: idx * 0.4 }}
              />
            </g>
          ))}
        </svg>

        {/* HUD corner brackets */}
        <Corner pos="tl" /><Corner pos="tr" /><Corner pos="bl" /><Corner pos="br" />

        {/* central glowing core tile */}
        <motion.div
          className="absolute grid place-items-center"
          style={{ left: `${center.x}%`, top: `${center.y}%`, translateX: '-50%', translateY: '-50%' }}
          animate={{ y: [-4, 4, -4] }}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <div
            className="grid place-items-center rounded-[22px]"
            style={{
              width: 104, height: 104,
              background: 'linear-gradient(150deg, rgba(var(--accent-rgb),0.95) 0%, rgba(var(--accent-rgb),0.55) 100%)',
              border: '1px solid rgba(255,255,255,0.35)',
              boxShadow: '0 14px 40px rgba(var(--accent-rgb),0.5), inset 0 1px 0 rgba(255,255,255,0.5)',
            }}
          >
            <A className="h-11 w-11" style={{ color: '#fff' }} aria-hidden="true" />
          </div>
        </motion.div>

        {/* satellite tiles */}
        {[{ s: sat1, Ico: B, d: 0 }, { s: sat2, Ico: C, d: 1.2 }].map(({ s, Ico, d }, i) => (
          <motion.div
            key={i}
            className="absolute grid place-items-center rounded-2xl"
            style={{
              left: `${s.x}%`, top: `${s.y}%`, translateX: '-50%', translateY: '-50%',
              width: 58, height: 58,
              background: 'rgba(var(--accent-rgb),0.10)',
              border: '1px solid rgba(var(--accent-rgb),0.4)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)',
            }}
            animate={{ y: [-5, 5, -5] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut', delay: d }}
          >
            <Ico className="h-6 w-6" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          </motion.div>
        ))}
      </div>
    </GlareHover>
  )
}

export function Showcase() {
  const { t } = useTranslation()

  return (
    <section id="tools" className="section scroll-mt-24">
      <div className="landing-shell flex flex-col gap-20 md:gap-28">
        {ROWS.map((row, i) => {
          const visualFirst = i % 2 === 1
          return (
            <div key={row.title} className="grid md:grid-cols-2 gap-10 md:gap-14 items-center">
              {/* Text */}
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.55, ease }}
                className={visualFirst ? 'md:order-2' : ''}
              >
                <span className="eyebrow">{t(row.eyebrow)}</span>
                <h2 className="display-2 mt-5 mb-4" style={{ color: 'var(--text-primary)' }}>{t(row.title)}</h2>
                <p className="lead mb-6">{t(row.desc)}</p>
                <ul className="space-y-3" role="list">
                  {BULLETS.map((b) => (
                    <li key={b} className="flex items-center gap-3 text-sm" style={{ color: 'var(--text-secondary)' }}>
                      <span className="grid place-items-center rounded-full shrink-0" style={{ width: 22, height: 22, background: 'var(--accent-dim)', color: 'var(--accent)' }}>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      {t(b)}
                    </li>
                  ))}
                </ul>
              </motion.div>

              {/* Visual */}
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.6, ease }}
                className={visualFirst ? 'md:order-1' : ''}
              >
                <ShowcaseVisual icons={row.icons} />
              </motion.div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
