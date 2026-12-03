import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { LayoutGrid, Search, SearchX, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Kbd, Skeleton } from '@/components/ui/misc'
import { CATEGORIES, TEMPLATES, type Template, type TemplateCategory } from '@/data/templates'
import { frameworkLabel } from '@/lib/site/types'
import { cn } from '@/lib/utils'
import { TemplateCard } from './TemplateCard'
import { TemplatePreviewDialog } from './TemplatePreviewDialog'

type Filter = 'all' | TemplateCategory
type Sort = 'popular' | 'new' | 'name'

export function TemplateGallery({ initialCategory, limit }: { initialCategory?: Filter; limit?: number }) {
  const [filter, setFilter] = useState<Filter>(initialCategory ?? 'all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('popular')
  const [preview, setPreview] = useState<Template | null>(null)
  const [loading, setLoading] = useState(true)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 450)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (initialCategory) setFilter(initialCategory)
  }, [initialCategory])

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: TEMPLATES.length }
    TEMPLATES.forEach((t) => (map[t.category] = (map[t.category] ?? 0) + 1))
    return map
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = TEMPLATES.filter((t) => (filter === 'all' || t.category === filter) && (!q || `${t.name} ${t.description} ${t.category} ${frameworkLabel(t.framework)}`.toLowerCase().includes(q)))
    const sorted = [...list].sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'new' ? Number(!!b.isNew) - Number(!!a.isNew) || b.uses - a.uses : b.uses - a.uses))
    return limit ? sorted.slice(0, limit) : sorted
  }, [filter, query, sort, limit])

  const tabs: { value: Filter; label: string }[] = [{ value: 'all', label: 'All' }, ...CATEGORIES]

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <LayoutGroup id="tpl-filter">
          <div role="tablist" aria-label="Template categories" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
            {tabs.map((c) => {
              const active = filter === c.value
              return (
                <button
                  key={c.value}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(c.value)}
                  className={cn('relative z-0 flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors', active ? 'text-bg' : 'text-muted hover:text-fg')}
                >
                  {active && <motion.span layoutId="tpl-pill" className="absolute inset-0 -z-10 rounded-full bg-fg" transition={{ type: 'spring', bounce: 0.18, duration: 0.45 }} />}
                  {c.label}
                  <span className={cn('font-mono text-[10px]', active ? 'text-bg/60' : 'text-subtle')}>{counts[c.value] ?? 0}</span>
                </button>
              )
            })}
          </div>
        </LayoutGroup>
        <div className="flex items-center gap-2">
          <div className="flex h-9 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 transition-colors focus-within:border-accent/60 lg:w-72 lg:flex-none">
            <Search className="size-4 text-subtle" aria-hidden />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
              placeholder="Search templates"
              aria-label="Search templates"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle"
            />
            {query ? (
              <button onClick={() => setQuery('')} aria-label="Clear search" className="text-subtle hover:text-fg">
                <X className="size-3.5" />
              </button>
            ) : (
              <Kbd>/</Kbd>
            )}
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            aria-label="Sort templates"
            className="h-9 rounded-xl border border-line bg-surface px-3 text-sm text-muted outline-none focus:border-accent/60"
          >
            <option value="popular">Most used</option>
            <option value="new">Newest</option>
            <option value="name">A–Z</option>
          </select>
        </div>
      </div>

      <p className="mt-4 text-xs text-subtle" aria-live="polite">
        {loading ? 'Loading templates…' : `${results.length} ${results.length === 1 ? 'template' : 'templates'}${query ? ` matching “${query}”` : ''}`}
      </p>

      {loading ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: limit ?? 6 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-2xl border border-line bg-surface">
              <Skeleton className="aspect-[16/10] rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-5/6" />
              </div>
            </div>
          ))}
        </div>
      ) : results.length ? (
        <motion.div layout className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {results.map((t, i) => (
              <TemplateCard key={t.id} template={t} index={i} onPreview={setPreview} />
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-line bg-surface text-subtle">
            <SearchX className="size-5" />
          </span>
          <p className="mt-4 font-medium">No templates found</p>
          <p className="mt-1 max-w-sm text-sm text-muted">Try a different keyword or category — or describe exactly what you need and generate it.</p>
          <div className="mt-5 flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setQuery('')
                setFilter('all')
              }}
            >
              <LayoutGrid className="size-3.5" /> Show all templates
            </Button>
          </div>
        </motion.div>
      )}
      <TemplatePreviewDialog template={preview} onClose={() => setPreview(null)} />
      <SlashFocus target={inputRef} />
    </div>
  )
}

function SlashFocus({ target }: { target: React.RefObject<HTMLInputElement | null> }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key !== '/' || el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return
      e.preventDefault()
      target.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [target])
  return null
}
