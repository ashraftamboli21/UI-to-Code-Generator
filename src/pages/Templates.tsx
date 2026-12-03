import { useSearchParams } from 'react-router'
import { TemplateGallery } from '@/components/templates/TemplateGallery'
import { Eyebrow } from '@/components/ui/misc'
import { CATEGORIES, TEMPLATES, type TemplateCategory } from '@/data/templates'

export default function Templates() {
  const [params] = useSearchParams()
  const raw = params.get('category')
  const category = CATEGORIES.some((c) => c.value === raw) ? (raw as TemplateCategory) : undefined
  return (
    <div className="relative">
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-80 bg-grid [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      <div aria-hidden className="absolute top-0 left-1/2 -z-10 h-60 w-[700px] -translate-x-1/2 rounded-full bg-accent/15 blur-3xl" />
      <div className="mx-auto max-w-7xl px-4 pt-14 pb-24 sm:px-6">
        <Eyebrow index="—">Template gallery</Eyebrow>
        <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Production-ready starting points.</h1>
        <p className="mt-4 max-w-xl text-muted">
          {TEMPLATES.length} templates across {CATEGORIES.length} categories. Every preview is rendered from real generated code — open one in the playground and make it yours.
        </p>
        <div className="mt-10">
          <TemplateGallery initialCategory={category} />
        </div>
      </div>
    </div>
  )
}
