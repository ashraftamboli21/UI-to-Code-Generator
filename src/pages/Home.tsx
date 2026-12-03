import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { Faq } from '@/components/home/Faq'
import { Hero } from '@/components/home/Hero'
import { UploadStudio } from '@/components/studio/UploadStudio'
import { Button } from '@/components/ui/button'
import { Magnetic } from '@/components/ui/effects'
import { SectionHeading } from '@/components/ui/misc'

export default function Home() {
  const { hash } = useLocation()

  useEffect(() => {
    if (!hash) return
    const id = hash.slice(1)
    const timer = setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: id === 'live-demo' ? 'center' : 'start' })
    }, 60)
    return () => clearTimeout(timer)
  }, [hash])

  const scrollToStudio = () => {
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <Hero />

      <section id="studio" className="relative scroll-mt-20 py-24 sm:py-28">
        <div aria-hidden className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-line-strong to-transparent" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              index="02"
              eyebrow="Try it now"
              title="Bring a design. Leave with a codebase."
              description="Drop or paste any UI screenshot. Review detected elements and generate clean HTML & React code — no account needed."
            />
            <ol className="flex gap-6 font-mono text-xs text-subtle">
              {['Upload', 'Review', 'Generate'].map((s, i) => (
                <li key={s} className="flex items-center gap-2">
                  <span className="flex size-5 items-center justify-center rounded-full border border-line text-[10px] text-muted">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
          <div className="relative mt-10">
            <div aria-hidden className="absolute -inset-px -z-10 rounded-[23px] bg-[linear-gradient(140deg,color-mix(in_srgb,var(--accent)_45%,transparent),transparent_35%,transparent_65%,color-mix(in_srgb,var(--accent-2)_35%,transparent))]" />
            <UploadStudio />
          </div>
        </div>
      </section>

      <Faq />

      <section className="px-4 pb-28 sm:px-6">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[28px] border border-line bg-surface px-6 py-16 text-center sm:py-20">
          <div aria-hidden className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
          <div aria-hidden className="absolute top-0 left-1/2 h-64 w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/30 blur-3xl" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-5xl">Your next interface is one upload away.</h2>
            <p className="mx-auto mt-4 max-w-lg text-muted">Join thousands of designers and engineers turning screenshots into shipped UI in minutes.</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Magnetic>
                <Button asChild variant="primary" size="lg" className="h-12 px-6">
                  <a
                    href="#studio"
                    onClick={(e) => {
                      e.preventDefault()
                      scrollToStudio()
                    }}
                  >
                    Start Building for Free
                  </a>
                </Button>
              </Magnetic>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
