import { useInView } from 'motion/react'
import { memo, useMemo, useRef } from 'react'
import { SiteRenderer } from '@/components/site/SiteRenderer'
import { Skeleton } from '@/components/ui/misc'
import type { Template } from '@/data/templates'
import { useElementSize } from '@/lib/hooks'
import { presetConfig } from '@/lib/site/presets'
import type { SiteConfig } from '@/lib/site/types'
import { cn } from '@/lib/utils'

export function templateConfig(t: Template) {
  return presetConfig(t.preset, { accent: t.accent, ...(t.category === 'components' ? {} : { brand: t.overrides?.brand ?? t.name.split(' ')[0] }), ...t.overrides })
}

/** Live-rendered, scaled-down site preview. Renders lazily when scrolled into view. */
export const SiteThumb = memo(function SiteThumb({ config, mobile, hoverScroll, className }: { config: SiteConfig; mobile?: boolean; hoverScroll?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '200px' })
  const { width } = useElementSize(ref)
  const base = mobile ? 390 : 1280
  const scale = width ? (mobile ? (width * 0.42) / base : width / base) : 0

  return (
    <div ref={ref} className={cn('relative aspect-[16/10] overflow-hidden bg-zinc-100', className)}>
      {!inView || !scale ? (
        <div className="absolute inset-0 space-y-2 p-4">
          <Skeleton className="h-3 w-1/3" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-3 w-1/2" />
          <div className="grid grid-cols-3 gap-2 pt-3">
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
            <Skeleton className="h-14" />
          </div>
        </div>
      ) : (
        <div
          aria-hidden
          className={cn('pointer-events-none absolute top-0 origin-top-left', mobile && 'left-1/2 overflow-hidden rounded-[18px] shadow-2xl ring-1 ring-black/10')}
          style={{ width: base, transform: `scale(${scale})`, marginLeft: mobile ? -(base * scale) / 2 : 0, marginTop: mobile ? 12 : 0 }}
        >
          <div className={cn('transition-transform duration-[2400ms] ease-in-out', hoverScroll && 'group-hover/card:-translate-y-[38%]')}>
            <SiteRenderer config={config} />
          </div>
        </div>
      )}
    </div>
  )
})

export const TemplateThumb = memo(function TemplateThumb({ template, hoverScroll, className }: { template: Template; hoverScroll?: boolean; className?: string }) {
  const config = useMemo(() => templateConfig(template), [template])
  return <SiteThumb config={config} mobile={template.category === 'mobile'} hoverScroll={hoverScroll} className={className} />
})
