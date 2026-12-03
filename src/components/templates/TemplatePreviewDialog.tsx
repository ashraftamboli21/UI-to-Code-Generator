import { Bookmark, BookmarkCheck, Check, Laptop, Smartphone } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { SiteRenderer } from '@/components/site/SiteRenderer'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/misc'
import { Segmented } from '@/components/ui/segmented'
import { categoryLabel, type Template } from '@/data/templates'
import { useElementSize } from '@/lib/hooks'
import { buildSpec } from '@/lib/site/spec'
import { ACCENTS, frameworkLabel, stylingLabel } from '@/lib/site/types'
import { templateConfig } from './TemplateThumb'
import { useTemplateActions } from './TemplateCard'

export function TemplatePreviewDialog({ template, onClose }: { template: Template | null; onClose: () => void }) {
  return (
    <Modal open={!!template} onOpenChange={(o) => !o && onClose()} title={template?.name ?? 'Template'} description={template?.description} className="max-w-6xl" bodyClassName="overflow-hidden">
      {template && <PreviewBody template={template} onClose={onClose} />}
    </Modal>
  )
}

function PreviewBody({ template: t, onClose }: { template: Template; onClose: () => void }) {
  const [device, setDevice] = useState<'desktop' | 'mobile'>(t.category === 'mobile' ? 'mobile' : 'desktop')
  const frameRef = useRef<HTMLDivElement>(null)
  const { width } = useElementSize(frameRef)
  const config = useMemo(() => templateConfig(t), [t])
  const sections = useMemo(() => buildSpec(config).sections.map((s) => s.component), [config])
  const { saved, use, toggleSave } = useTemplateActions()
  const base = device === 'mobile' ? 390 : 1280
  const scale = width ? Math.min(1, (width - (device === 'mobile' ? 0 : 0)) / base) : 0
  const isSaved = saved.includes(t.id)

  return (
    <div className="grid h-[min(72vh,720px)] lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="flex min-h-0 flex-col bg-surface-2/40">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <Segmented
            label="Preview device"
            layoutId="tpl-device"
            size="sm"
            value={device}
            onChange={setDevice}
            items={[
              { value: 'desktop', label: 'Desktop', icon: <Laptop /> },
              { value: 'mobile', label: 'Mobile', icon: <Smartphone /> },
            ]}
          />
          <span className="font-mono text-[11px] text-subtle">{base}px · interactive</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto bg-dots p-4 scrollbar-thin" data-site-scroll>
          <div ref={frameRef} className="mx-auto" style={{ width: device === 'mobile' ? 390 : '100%' }}>
            {scale > 0 && (
              <div className="overflow-hidden rounded-xl border border-line shadow-2xl" style={{ height: 'auto' }}>
                <div style={{ width: base, zoom: scale } as React.CSSProperties}>
                  <SiteRenderer config={config} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <aside className="flex flex-col border-t border-line p-5 lg:border-t-0 lg:border-l">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="accent">{categoryLabel(t.category)}</Badge>
          {t.isNew && <Badge tone="success">New</Badge>}
        </div>
        <dl className="mt-5 space-y-3 text-sm">
          {[
            ['Framework', frameworkLabel(t.framework)],
            ['Styling', stylingLabel(t.styling)],
            ['Accent', ACCENTS[t.accent].label],
            ['Used by', `${t.uses.toLocaleString()} projects`],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-3">
              <dt className="text-muted">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <h4 className="mt-6 font-mono text-[11px] tracking-wider text-subtle uppercase">Includes</h4>
        <ul className="mt-2 space-y-1.5 text-sm">
          {sections.map((s) => (
            <li key={s} className="flex items-center gap-2 text-muted">
              <Check className="size-3.5 text-success" /> <span className="font-mono text-xs text-fg">&lt;{s} /&gt;</span>
            </li>
          ))}
          <li className="flex items-center gap-2 text-muted">
            <Check className="size-3.5 text-success" /> Responsive breakpoints
          </li>
        </ul>
        <div className="mt-auto grid gap-2 pt-6">
          <Button
            variant="primary"
            onClick={() => {
              onClose()
              use(t)
            }}
          >
            Use Template
          </Button>
          <Button variant="secondary" onClick={() => toggleSave(t)} aria-pressed={isSaved}>
            {isSaved ? <BookmarkCheck className="size-4 text-accent" /> : <Bookmark className="size-4" />}
            {isSaved ? 'Saved' : 'Save for later'}
          </Button>
        </div>
      </aside>
    </div>
  )
}
