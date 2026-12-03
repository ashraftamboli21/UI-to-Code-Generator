import { AnimatePresence, motion } from 'motion/react'
import {
  Boxes,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Component,
  Folder,
  FolderOpen,
  ImageUp,
  LayoutDashboard,
  MessageSquareText,
  PenTool,
  Plus,
  Search,
  Star,
  X,
  LayoutTemplate,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { FigmaIcon } from '@/components/ui/brand-icons'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from '@/components/ui/dropdown'
import { Tip } from '@/components/ui/tooltip'
import { buildSpec, type SNode } from '@/lib/site/spec'
import { frameworkLabel } from '@/lib/site/types'
import { openUI, setActiveProject, useStore, type InputKind } from '@/lib/store'
import { cn, timeAgo } from '@/lib/utils'
import { useWorkspace } from './context'
import { FileIcon } from './FileIcon'

type Tree = { name: string; path: string; children?: Tree[] }

function buildTree(paths: string[]): Tree[] {
  const root: Tree = { name: '', path: '', children: [] }
  for (const p of paths) {
    const parts = p.split('/')
    let node = root
    parts.forEach((part, i) => {
      const path = parts.slice(0, i + 1).join('/')
      let child = node.children!.find((c) => c.name === part)
      if (!child) {
        child = { name: part, path, children: i < parts.length - 1 ? [] : undefined }
        node.children!.push(child)
      }
      node = child
    })
  }
  const sort = (list: Tree[]): Tree[] =>
    list
      .sort((a, b) => (!!b.children === !!a.children ? a.name.localeCompare(b.name) : b.children ? 1 : -1))
      .map((n) => (n.children ? { ...n, children: sort(n.children) } : n))
  return sort(root.children!)
}

export const SOURCE_META: Record<InputKind, { label: string; icon: ReactNode }> = {
  screenshot: { label: 'Screenshot', icon: <ImageUp className="size-3.5" /> },
  figma: { label: 'Figma', icon: <FigmaIcon className="h-3.5 w-2.5" /> },
  sketch: { label: 'Sketch', icon: <PenTool className="size-3.5" /> },
  prompt: { label: 'Prompt', icon: <MessageSquareText className="size-3.5" /> },
  template: { label: 'Template', icon: <LayoutTemplate className="size-3.5" /> },
}

function Section({ title, count, children, defaultOpen = true, action }: { title: string; count?: number; children: ReactNode; defaultOpen?: boolean; action?: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="border-b border-line/70 last:border-b-0">
      <div className="flex h-8 items-center pr-2">
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex h-full flex-1 items-center gap-1 px-2 text-[11px] font-semibold tracking-wider text-subtle uppercase hover:text-fg">
          <ChevronRight className={cn('size-3 transition-transform', open && 'rotate-90')} />
          {title}
          {count !== undefined && <span className="ml-1 font-mono font-normal">{count}</span>}
        </button>
        {action}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden">
            <div className="pb-2">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

export function Explorer() {
  const ws = useWorkspace()
  const navigate = useNavigate()
  const projects = useStore((s) => s.projects)
  const uploads = useStore((s) => s.uploads)
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [viewDesign, setViewDesign] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? ws.paths.filter((p) => p.toLowerCase().includes(q)) : ws.paths
  }, [ws.paths, query])
  const tree = useMemo(() => buildTree(filtered), [filtered])
  const spec = useMemo(() => buildSpec(ws.project.config), [ws.project.config])

  const renderTree = (nodes: Tree[], depth: number): ReactNode =>
    nodes.map((n) => {
      if (n.children) {
        const open = query ? true : !collapsed.has(n.path)
        return (
          <li key={n.path}>
            <button
              onClick={() => setCollapsed((s) => (s.has(n.path) ? new Set([...s].filter((x) => x !== n.path)) : new Set([...s, n.path])))}
              aria-expanded={open}
              className="flex h-7 w-full items-center gap-1.5 rounded-md pr-2 text-left text-[13px] text-muted hover:bg-surface-2 hover:text-fg"
              style={{ paddingLeft: 8 + depth * 12 }}
            >
              <ChevronDown className={cn('size-3 shrink-0 transition-transform', !open && '-rotate-90')} />
              {open ? <FolderOpen className="size-3.5 shrink-0 text-accent/80" /> : <Folder className="size-3.5 shrink-0 text-accent/80" />}
              <span className="truncate">{n.name}</span>
            </button>
            {open && <ul>{renderTree(n.children, depth + 1)}</ul>}
          </li>
        )
      }
      const active = ws.activePath === n.path
      const errs = ws.problems[n.path]?.length
      return (
        <li key={n.path}>
          <button
            onClick={() => ws.openFile(n.path)}
            aria-current={active ? 'true' : undefined}
            className={cn('group relative flex h-7 w-full items-center gap-1.5 rounded-md pr-2 text-left text-[13px] transition-colors', active ? 'bg-accent/12 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg')}
            style={{ paddingLeft: 22 + depth * 12 }}
          >
            {active && <span className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-accent" />}
            <FileIcon path={n.path} />
            <span className={cn('truncate', errs && 'text-danger')}>{n.name}</span>
            {errs ? (
              <span className="ml-auto font-mono text-[10px] text-danger">{errs}</span>
            ) : ws.modified.has(n.path) ? (
              <Tip content="Modified">
                <span className="ml-auto size-1.5 rounded-full bg-warning" />
              </Tip>
            ) : null}
          </button>
        </li>
      )
    })

  const named = (root: SNode) => (root.children ?? []).filter((c): c is SNode => typeof c !== 'string' && !!c.name && c.tag !== 'icon').slice(0, 4)
  const designProjects = projects.slice(0, 6)
  const source = SOURCE_META[ws.project.source]

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="border-b border-line p-2">
        <Menu>
          <MenuTrigger asChild>
            <button className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-surface-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-accent">{source.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{ws.project.name}</span>
                <span className="block truncate text-[11px] text-subtle">
                  {frameworkLabel(ws.project.options.framework)} · {source.label}
                </span>
              </span>
              <ChevronsUpDown className="size-3.5 text-subtle" />
            </button>
          </MenuTrigger>
          <MenuContent align="start" className="w-64">
            <MenuLabel>Recent projects</MenuLabel>
            {projects.slice(0, 6).map((p) => (
              <MenuItem key={p.id} icon={p.favorite ? <Star className="fill-warning !text-warning" /> : <Folder />} onSelect={() => setActiveProject(p.id)} shortcut={p.id === ws.project.id ? '✓' : undefined}>
                {p.name}
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuItem icon={<Plus />} onSelect={() => openUI('newProject')}>
              New project
            </MenuItem>
            <MenuItem icon={<LayoutDashboard />} onSelect={() => navigate('/dashboard')}>
              All projects
            </MenuItem>
          </MenuContent>
        </Menu>
        <div className="mt-2 flex h-8 items-center gap-2 rounded-lg border border-line bg-surface-2/50 px-2.5 focus-within:border-accent/60">
          <Search className="size-3.5 text-subtle" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search files" aria-label="Search files" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-subtle" />
          {query && (
            <button onClick={() => setQuery('')} aria-label="Clear search" className="text-subtle hover:text-fg">
              <X className="size-3" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
        <Section title="Files" count={filtered.length}>
          {filtered.length ? <ul className="px-1.5">{renderTree(tree, 0)}</ul> : <p className="px-4 py-3 text-xs text-subtle">No files match “{query}”.</p>}
        </Section>

        <Section title="Components" count={spec.sections.length}>
          <ul className="px-1.5 text-[13px]">
            <li className="flex h-7 items-center gap-1.5 px-2 text-muted">
              <Boxes className="size-3.5 text-accent/80" /> App
            </li>
            {spec.sections.map((s) => {
              const isSel = ws.selected?.component === s.component && ws.selected.node === s.root.name
              return (
                <li key={s.component}>
                  <button
                    onClick={() => {
                      ws.select({ node: s.root.name!, component: s.component })
                      ws.jumpToNode(s.root.name!)
                    }}
                    className={cn('flex h-7 w-full items-center gap-1.5 rounded-md pr-2 pl-6 text-left transition-colors', isSel ? 'bg-accent/12 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg')}
                  >
                    <Component className="size-3.5 shrink-0 text-sky-400" />
                    <span className="font-mono text-xs">{s.component}</span>
                  </button>
                  <ul>
                    {named(s.root).map((n) => (
                      <li key={n.name}>
                        <button
                          onClick={() => {
                            ws.select({ node: n.name!, component: s.component })
                            ws.jumpToNode(n.name!)
                          }}
                          className={cn(
                            'flex h-6 w-full items-center gap-1.5 rounded-md pr-2 pl-11 text-left text-xs transition-colors',
                            ws.selected?.node === n.name ? 'bg-accent/12 text-fg' : 'text-subtle hover:bg-surface-2 hover:text-fg',
                          )}
                        >
                          <span className="font-mono" style={{ color: 'var(--tok-tag)' }}>
                            {n.tag}
                          </span>
                          <span className="truncate">.{n.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </li>
              )
            })}
          </ul>
        </Section>

        <Section title="Uploaded designs" count={designProjects.length} defaultOpen={false}>
          <div className="grid grid-cols-2 gap-2 px-3">
            {designProjects.map((p) => {
              const img = uploads[p.id]
              const meta = SOURCE_META[p.source]
              return (
                <button
                  key={p.id}
                  onClick={() => (img ? setViewDesign(img) : setActiveProject(p.id))}
                  className={cn('group overflow-hidden rounded-lg border text-left transition-colors', p.id === ws.project.id ? 'border-accent/60' : 'border-line hover:border-line-strong')}
                  title={p.name}
                >
                  <span className="relative block aspect-[4/3] bg-surface-2">
                    {img ? (
                      <img src={img} alt="" className="size-full object-cover object-top" />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center text-subtle">{meta.icon}</span>
                    )}
                  </span>
                  <span className="block truncate px-1.5 py-1 text-[10.5px] text-muted">{p.name}</span>
                </button>
              )
            })}
          </div>
        </Section>

        <Section
          title="Recent projects"
          count={projects.length}
          action={
            <Tip content="New project" kbd={['⌘', 'N']}>
              <Button size="icon-xs" variant="ghost" aria-label="New project" onClick={() => openUI('newProject')}>
                <Plus className="size-3.5" />
              </Button>
            </Tip>
          }
        >
          <ul className="px-1.5">
            {projects.slice(0, 6).map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => setActiveProject(p.id)}
                  className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors', p.id === ws.project.id ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2 hover:text-fg')}
                >
                  <span className="text-subtle">{SOURCE_META[p.source].icon}</span>
                  <span className="min-w-0 flex-1 truncate text-[13px]">{p.name}</span>
                  <span className="shrink-0 text-[10.5px] text-subtle">{timeAgo(p.updatedAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      </div>
      <Modal open={!!viewDesign} onOpenChange={(o) => !o && setViewDesign(null)} title="Source design" description={ws.project.name} className="max-w-4xl">
        {viewDesign && <img src={viewDesign} alt="Uploaded design" className="w-full bg-surface-2 object-contain" />}
      </Modal>
    </div>
  )
}
