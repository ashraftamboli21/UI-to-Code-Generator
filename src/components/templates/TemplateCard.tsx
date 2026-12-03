import { motion } from 'motion/react'
import { Bookmark, BookmarkCheck, Eye } from 'lucide-react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/misc'
import { Tip } from '@/components/ui/tooltip'
import { categoryLabel, type Template } from '@/data/templates'
import { startFromTemplate } from '@/lib/actions'
import { frameworkLabel, stylingLabel } from '@/lib/site/types'
import { toggleSavedTemplate, useStore } from '@/lib/store'
import { cn } from '@/lib/utils'
import { TemplateThumb } from './TemplateThumb'

export function useTemplateActions() {
  const navigate = useNavigate()
  const saved = useStore((s) => s.savedTemplates)
  return {
    saved,
    use: (t: Template) => {
      startFromTemplate(t)
      navigate('/playground')
    },
    toggleSave: (t: Template) => {
      const was = saved.includes(t.id)
      toggleSavedTemplate(t.id)
      toast(was ? 'Removed from saved templates' : 'Saved to your dashboard', { description: t.name })
    },
  }
}

export function TemplateCard({ template: t, onPreview, index = 0 }: { template: Template; onPreview: (t: Template) => void; index?: number }) {
  const { saved, use, toggleSave } = useTemplateActions()
  const isSaved = saved.includes(t.id)
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', stiffness: 260, damping: 28, delay: Math.min(index, 8) * 0.035 }}
      className="group/card relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-[border-color,box-shadow] duration-300 hover:border-line-strong hover:shadow-[0_24px_60px_-30px_var(--glow)]"
    >
      <div className="relative">
        <TemplateThumb template={t} hoverScroll className="border-b border-line" />
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-0 backdrop-blur-[2px] transition-opacity duration-300 group-focus-within/card:opacity-100 group-hover/card:opacity-100">
          <Button size="sm" variant="secondary" className="translate-y-2 transition-transform duration-300 group-hover/card:translate-y-0" onClick={() => onPreview(t)}>
            <Eye className="size-3.5" /> Preview
          </Button>
          <Button size="sm" variant="primary" className="translate-y-2 transition-transform delay-75 duration-300 group-hover/card:translate-y-0" onClick={() => use(t)}>
            Use Template
          </Button>
        </div>
        <div className="absolute top-3 left-3 flex gap-1.5">
          <Badge className="border-white/20 bg-black/55 text-white backdrop-blur">{frameworkLabel(t.framework)}</Badge>
          {t.isNew && <Badge className="border-transparent bg-accent text-white">New</Badge>}
        </div>
        <Tip content={isSaved ? 'Remove from saved' : 'Save template'}>
          <button
            onClick={() => toggleSave(t)}
            aria-pressed={isSaved}
            aria-label={isSaved ? `Unsave ${t.name}` : `Save ${t.name}`}
            className={cn('absolute top-3 right-3 flex size-7 items-center justify-center rounded-lg border border-white/20 bg-black/55 text-white backdrop-blur transition hover:bg-black/75', isSaved && 'text-violet-300')}
          >
            {isSaved ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />}
          </button>
        </Tip>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[15px] font-semibold tracking-tight">{t.name}</h3>
          <span className="shrink-0 font-mono text-[10.5px] text-subtle">{(t.uses / 1000).toFixed(1)}k uses</span>
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{t.description}</p>
        <div className="mt-auto flex items-center gap-1.5 pt-4 text-[11px] text-subtle">
          <span>{categoryLabel(t.category)}</span>
          <span aria-hidden>·</span>
          <span>{stylingLabel(t.styling)}</span>
        </div>
      </div>
    </motion.article>
  )
}
