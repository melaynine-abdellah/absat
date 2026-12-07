'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from '@/lib/i18n'
import { ISO_SCENES } from './motion/IsoScenes'
import { gsap, prefersReducedMotion, useIsoLayoutEffect } from './motion/gsap'

const SHOTS = ['dashboard', 'studio-video', 'dubbing', 'transcription', 'studio-photo', 'shorts', 'projects']
/** Where the message goes. There is no contact endpoint in the API, so the form opens the mail app. */
const TO = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? ''

/**
 * Write to us: a form card over a tilted wall of app screens. The wall drifts as the page
 * scrolls; the form opens the visitor's mail app with the message already written.
 */
export function Contact() {
  const { t } = useTranslation()
  const section = useRef<HTMLElement>(null)
  const wall = useRef<HTMLDivElement>(null)
  const [agree, setAgree] = useState(false)

  useIsoLayoutEffect(() => {
    const el = section.current
    if (!el || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.fromTo(wall.current, { yPercent: 6 }, {
        yPercent: -6, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
      })
      gsap.from('[data-contact-card]', {
        y: 50, opacity: 0, duration: 1, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 70%', once: true },
      })
      gsap.from('[data-contact-card] [data-iso-box]', {
        y: -30, opacity: 0, duration: 0.9, ease: 'back.out(2.2)', delay: 0.3,
        scrollTrigger: { trigger: el, start: 'top 70%', once: true },
      })
    }, el)
    return () => ctx.revert()
  }, [])

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const body = `${f.get('message') ?? ''}\n\n— ${f.get('name') ?? ''} <${f.get('email') ?? ''}>`
    window.location.href = `mailto:${TO}?subject=${encodeURIComponent(t('lp_contact_subject'))}&body=${encodeURIComponent(body)}`
  }

  const Envelope = ISO_SCENES.envelope
  const field = 'w-full bg-transparent py-3 text-[15px] outline-none transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]'
  const line = { borderBottom: '1px solid var(--panel-border)', color: 'var(--text-primary)' }

  return (
    <section ref={section} id="contact" className="relative scroll-mt-24 overflow-hidden py-28 md:py-36">
      {/* The wall of screens */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2" style={{ width: '230%', transform: 'translate(-50%, -50%) rotate(-24deg) skewX(8deg)' }}>
        <div ref={wall} className="grid grid-cols-8 gap-5">
          {Array.from({ length: 96 }, (_, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={i}
              src={`/screenshots/noir/${SHOTS[(i * 3) % SHOTS.length]}.png`}
              alt=""
              className="block aspect-[16/10] w-full object-cover object-top"
              style={{ border: '1px solid var(--panel-border)' }}
            />
          ))}
        </div>
        </div>
        <div className="absolute inset-0" style={{ background: 'color-mix(in srgb, var(--bg-0) 45%, transparent)' }} />
        <div className="absolute inset-x-0 bottom-0 h-1/3" style={{ background: 'linear-gradient(to bottom, transparent, var(--bg-0))' }} />
        <div className="absolute inset-x-0 top-0 h-1/4" style={{ background: 'linear-gradient(to top, transparent, var(--bg-0))' }} />
      </div>

      <div className="landing-shell relative z-10">
        <div
          data-contact-card
          className="mx-auto max-w-[690px] px-6 py-12 text-center sm:px-14"
          style={{ background: 'var(--bg-1)', border: '1px solid var(--panel-border)', boxShadow: '0 40px 90px rgba(0,0,0,0.45)' }}
        >
          <div className="mx-auto h-[150px] w-[200px]"><Envelope /></div>
          <h2 className="display-2 mt-8" style={{ color: 'var(--text-primary)' }}>{t('lp_contact_title')}</h2>
          <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{t('lp_contact_sub')}</p>

          <form onSubmit={send} className="mt-10 text-start">
            <div className="grid gap-x-6 sm:grid-cols-2">
              <input name="name" required autoComplete="name" placeholder={t('lp_contact_name')} aria-label={t('lp_contact_name')} className={field} style={line} />
              <input name="email" type="email" required autoComplete="email" placeholder={t('lp_contact_email')} aria-label={t('lp_contact_email')} className={field} style={line} dir="ltr" />
            </div>
            <textarea name="message" required rows={3} placeholder={t('lp_contact_msg')} aria-label={t('lp_contact_msg')} className={`${field} mt-2 resize-none`} style={line} />

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <label className="inline-flex cursor-pointer items-center gap-3 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
                <input type="checkbox" required checked={agree} onChange={(e) => setAgree(e.target.checked)} className="peer sr-only" />
                <span
                  aria-hidden="true"
                  className="grid h-4 w-4 place-items-center peer-focus-visible:outline peer-focus-visible:outline-2"
                  style={{ border: '1px solid var(--text-muted)', background: agree ? 'var(--accent-solid)' : 'transparent' }}
                >
                  {agree && <span className="h-1.5 w-1.5" style={{ background: 'var(--on-accent)' }} />}
                </span>
                {t('lp_contact_agree')}
              </label>
              <button
                type="submit"
                className="h-11 px-5 text-[14px] font-semibold"
                style={{ background: 'var(--accent-solid)', color: 'var(--on-accent)' }}
              >
                {t('lp_contact_send')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  )
}
