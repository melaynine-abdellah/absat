import { LandingNav } from '@/components/marketing/LandingNav'
import { Hero } from '@/components/marketing/Hero'
import { ValueChips } from '@/components/marketing/ValueChips'
import { LogoMarquee } from '@/components/marketing/LogoMarquee'
import { FeatureGrid } from '@/components/marketing/FeatureGrid'
import { HowItWorks } from '@/components/marketing/HowItWorks'
import { ContentTypes } from '@/components/marketing/ContentTypes'
import { Templates } from '@/components/marketing/Templates'
import { Showcase } from '@/components/marketing/Showcase'
import { Comparison } from '@/components/marketing/Comparison'
import { Testimonials } from '@/components/marketing/Testimonials'
import { Pricing } from '@/components/marketing/Pricing'
import { FAQ } from '@/components/marketing/FAQ'
import { CTABand } from '@/components/marketing/CTABand'
import { LandingFooter } from '@/components/marketing/LandingFooter'
import { ScrollReveal } from '@/components/marketing/ScrollReveal'

export default function HomePage() {
  return (
    <div style={{ background: 'var(--bg-0)', color: 'var(--text-primary)', overflowX: 'hidden' }}>
      <LandingNav />
      <main>
        <Hero />
        <ValueChips />
        <ScrollReveal y={22}>
          <LogoMarquee />
        </ScrollReveal>
        <ScrollReveal>
          <FeatureGrid />
        </ScrollReveal>
        <ScrollReveal>
          <HowItWorks />
        </ScrollReveal>
        <ScrollReveal>
          <ContentTypes />
        </ScrollReveal>
        <ScrollReveal>
          <Templates />
        </ScrollReveal>
        <ScrollReveal>
          <Showcase />
        </ScrollReveal>
        <ScrollReveal>
          <Comparison />
        </ScrollReveal>
        <ScrollReveal>
          <Testimonials />
        </ScrollReveal>
        <ScrollReveal>
          <FAQ />
        </ScrollReveal>
        <ScrollReveal y={24} amount={0.24}>
          <CTABand />
        </ScrollReveal>
      </main>
      <ScrollReveal y={18} amount={0.18}>
        <LandingFooter />
      </ScrollReveal>
    </div>
  )
}
