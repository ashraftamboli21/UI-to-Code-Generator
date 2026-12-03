import { AnimatePresence, motion } from 'motion/react'
import {
  CircleCheck,
  CircleExclamationPoint,
  Code,
  Copy,
  Download,
  Ellipsis,
  FolderOpen,
  FolderPlus,
  Info,
  LayoutGrid,
  List,
  Pencil,
  Search,
  Star,
  Trash2,
} from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ActivityChart } from '@/components/dashboard/ActivityChart'
import { SiteThumb } from '@/components/templates/TemplateThumb'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/dropdown'
import { Magnetic } from '@/components/ui/effects'
import { Badge } from '@/components/ui/misc'
import { Segmented } from '@/components/ui/segmented'
import { Tip } from '@/components/ui/tooltip'
import { SOURCE_META } from '@/components/workspace/Explorer'
import { templateById } from '@/data/templates'
import { frameworkLabel, stylingLabel } from '@/lib/site/types'
import { deleteProject, duplicateProject, getState, openUI, renameProject, restoreProject, setActiveProject, toggleFavorite, useStore, type HistoryEntry, type Project } from '@/lib/store'
import { cn, timeAgo } from '@/lib/utils'

export default function Dashboard() {
  const user = useStore((s) => s.user)
  const projects = useStore((s) => s.projects)
  const history = useStore((s) => s.history)
  const totalGenerations = projects.reduce((n, p) => n + p.generations, 0)
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs text-accent">
            {projects.length} {projects.length === 1 ? 'project' : 'projects'}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            {greeting}
            {user ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="mt-1 text-sm text-muted">Pick up where you left off, or start something new.</p>
        </div>
        <div className="flex gap-2">
          <Magnetic>
            <Button variant="primary" onClick={() => openUI('newProject')}>
              <FolderPlus className="size-4" /> New Project
            </Button>
          </Magnetic>
        </div>
      </div>

      {!user && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-accent/25 bg-accent/[0.06] px-4 py-3 sm:flex-row sm:items-center">
          <Info className="size-4 shrink-0 text-accent" />
          <p className="flex-1 text-sm">
            Projects are saved on this device — sign in to your account to keep your workspace connected.
          </p>
          <Button size="sm" variant="secondary" onClick={() => openUI('signIn')}>
            Sign in
          </Button>
        </div>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Stat label="Total code generations" value={totalGenerations.toLocaleString()} hint={`${history.filter((h) => h.kind === 'generate').length} in the last 30 days`} icon={<Code />} />
        <Stat label="Projects" value={String(projects.length)} hint={`${projects.filter((p) => p.favorite).length} favorites`} icon={<FolderOpen />} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <ActivityChart />
        <HistoryCard history={history} />
      </div>

      <ProjectsSection projects={projects} />
    </div>
  )
}

function Stat({ label, value, hint, icon }: { label: string; value: string; hint: string; icon: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted">{label}</p>
        <span className="text-subtle [&_svg]:size-4">{icon}</span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-subtle">{hint}</p>
    </motion.div>
  )
}

function HistoryCard({ history }: { history: HistoryEntry[] }) {
  const [filter, setFilter] = useState<'all' | HistoryEntry['kind']>('all')
  const list = useMemo(() => history.filter((h) => filter === 'all' || h.kind === filter).slice(0, 8), [history, filter])
  const icon = { generate: <Code className="size-3.5" />, edit: <Pencil className="size-3.5" />, export: <Download className="size-3.5" /> }
  return (
    <div className="flex flex-col rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between gap-3 p-5 pb-3">
        <h2 className="text-sm font-semibold">Generation history</h2>
        <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filter history" className="h-7 rounded-md border border-line bg-surface px-2 text-xs text-muted outline-none">
          <option value="all">All activity</option>
          <option value="generate">Generations</option>
          <option value="export">Exports</option>
        </select>
      </div>
      {list.length ? (
        <ol className="relative flex-1 px-5 pb-4">
          <span aria-hidden className="absolute top-2 bottom-6 left-[31px] w-px bg-line" />
          {list.map((h) => (
            <li key={h.id} className="relative flex gap-3 py-2">
              <span className={cn('relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border bg-surface', h.status === 'failed' ? 'border-danger/40 text-danger' : 'border-line text-accent')}>
                {h.status === 'failed' ? <CircleExclamationPoint className="size-3.5" /> : icon[h.kind]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px]">{h.label}</p>
                <p className="truncate text-[11.5px] text-subtle">
                  {h.projectName} · {frameworkLabel(h.framework)} · {timeAgo(h.at)}
                  {h.durationMs > 0 && ` · ${(h.durationMs / 1000).toFixed(1)}s`}
                </p>
              </div>
              {h.status === 'success' ? <CircleCheck className="mt-1 size-3.5 shrink-0 text-success/80" /> : <Badge tone="danger">Failed</Badge>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="px-5 pb-6 text-sm text-muted">No activity of this type yet.</p>
      )}
    </div>
  )
}

function ProjectsSection({ projects }: { projects: Project[] }) {
  const navigate = useNavigate()
  const uploads = useStore((s) => s.uploads)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [tab, setTab] = useState<'all' | 'favorites'>('all')
  const [query, setQuery] = useState('')
  const [renaming, setRenaming] = useState<Project | null>(null)
  const [deleting, setDeleting] = useState<Project | null>(null)

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return projects.filter((p) => (tab === 'all' || p.favorite) && (!q || p.name.toLowerCase().includes(q)))
  }, [projects, tab, query])

  const open = (p: Project) => {
    setActiveProject(p.id)
    navigate('/playground')
  }
  const duplicate = (p: Project) => {
    duplicateProject(p.id)
    toast.success('Project duplicated', { description: `${p.name} (copy)` })
  }
  const confirmDelete = () => {
    if (!deleting) return
    const index = getState().projects.findIndex((p) => p.id === deleting.id)
    const snapshot = deleting
    deleteProject(deleting.id)
    setDeleting(null)
    toast('Project deleted', { description: snapshot.name, action: { label: 'Undo', onClick: () => restoreProject(snapshot, index) } })
  }

  const actions = (p: Project) => (
    <Menu>
      <MenuTrigger asChild>
        <Button size="icon-xs" variant="ghost" aria-label={`Actions for ${p.name}`}>
          <Ellipsis className="size-4" />
        </Button>
      </MenuTrigger>
      <MenuContent>
        <MenuItem icon={<Code />} onSelect={() => open(p)}>
          Open in playground
        </MenuItem>
        <MenuItem icon={<Pencil />} onSelect={() => setRenaming(p)}>
          Rename
        </MenuItem>
        <MenuItem icon={<Copy />} onSelect={() => duplicate(p)}>
          Duplicate
        </MenuItem>
        <MenuItem icon={<Star />} onSelect={() => toggleFavorite(p.id)}>
          {p.favorite ? 'Remove from favorites' : 'Add to favorites'}
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={<Trash2 />} destructive onSelect={() => setDeleting(p)}>
          Delete
        </MenuItem>
      </MenuContent>
    </Menu>
  )

  const star = (p: Project, className?: string) => (
    <Tip content={p.favorite ? 'Unfavorite' : 'Favorite'}>
      <button onClick={() => toggleFavorite(p.id)} aria-pressed={p.favorite} aria-label={p.favorite ? `Unfavorite ${p.name}` : `Favorite ${p.name}`} className={cn('flex size-7 items-center justify-center rounded-md transition-colors hover:bg-surface-2', className)}>
        <Star className={cn('size-3.5', p.favorite ? 'fill-warning text-warning' : 'text-subtle')} />
      </button>
    </Tip>
  )

  return (
    <section className="mt-12" aria-labelledby="projects-heading">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <h2 id="projects-heading" className="text-lg font-semibold tracking-tight">
            Recent projects
          </h2>
          <Segmented
            label="Project filter"
            layoutId="proj-tab"
            size="sm"
            value={tab}
            onChange={setTab}
            items={[
              { value: 'all', label: 'All' },
              { value: 'favorites', label: 'Favorites', icon: <Star /> },
            ]}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex h-8 flex-1 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 focus-within:border-accent/60 sm:w-56 sm:flex-none">
            <Search className="size-3.5 text-subtle" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search projects" aria-label="Search projects" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-subtle" />
          </div>
          <Segmented
            label="Layout"
            layoutId="proj-view"
            size="sm"
            value={view}
            onChange={setView}
            items={[
              { value: 'grid', label: 'Grid view', icon: <LayoutGrid />, hideLabel: true },
              { value: 'list', label: 'List view', icon: <List />, hideLabel: true },
            ]}
          />
        </div>
      </div>

      {list.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-line bg-surface text-subtle">{tab === 'favorites' ? <Star className="size-5" /> : <FolderOpen className="size-5" />}</span>
          <p className="mt-4 font-medium">{query ? 'No matching projects' : tab === 'favorites' ? 'No favorites yet' : 'No projects yet'}</p>
          <p className="mt-1 max-w-sm text-sm text-muted">{tab === 'favorites' && !query ? 'Star a project to pin it here.' : 'Upload a screenshot to generate your first project.'}</p>
          <Button className="mt-5" size="sm" variant="primary" onClick={() => openUI('newProject')}>
            <FolderPlus className="size-3.5" /> New Project
          </Button>
        </div>
      ) : view === 'grid' ? (
        <motion.div layout className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {list.map((p, i) => (
              <motion.article
                layout
                key={p.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.03 } }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="group/card overflow-hidden rounded-2xl border border-line bg-surface transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-[0_20px_50px_-30px_var(--glow)]"
              >
                <button onClick={() => open(p)} className="block w-full text-left" aria-label={`Open ${p.name}`}>
                  {uploads[p.id] ? (
                    <div className="aspect-[16/10] overflow-hidden border-b border-line bg-surface-2">
                      <img src={uploads[p.id]} alt="" className="size-full object-cover object-top transition-transform duration-500 group-hover/card:scale-[1.03]" />
                    </div>
                  ) : (
                    <SiteThumb config={p.config} hoverScroll className="border-b border-line" />
                  )}
                </button>
                <div className="flex items-start gap-2 p-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[14px] font-semibold">{p.name}</h3>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-subtle">
                      {SOURCE_META[p.source].icon}
                      {frameworkLabel(p.options.framework)} · {stylingLabel(p.options.styling)} · {timeAgo(p.updatedAt)}
                    </p>
                  </div>
                  {star(p)}
                  {actions(p)}
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs text-subtle">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Name
                </th>
                <th scope="col" className="hidden px-4 py-2.5 font-medium md:table-cell">
                  Stack
                </th>
                <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">
                  Generations
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Updated
                </th>
                <th scope="col" className="w-20 px-4 py-2.5">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <AnimatePresence initial={false}>
                {list.map((p) => (
                  <motion.tr layout key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="border-b border-line/60 last:border-b-0 hover:bg-surface-2/50">
                    <td className="px-4 py-2.5">
                      <button onClick={() => open(p)} className="flex items-center gap-2.5 text-left font-medium hover:text-accent">
                        <span className="flex size-7 items-center justify-center rounded-lg border border-line text-subtle">{SOURCE_META[p.source].icon}</span>
                        {p.name}
                      </button>
                    </td>
                    <td className="hidden px-4 py-2.5 text-muted md:table-cell">
                      {frameworkLabel(p.options.framework)} · {stylingLabel(p.options.styling)}
                    </td>
                    <td className="hidden px-4 py-2.5 font-mono text-xs text-muted sm:table-cell">{p.generations}</td>
                    <td className="px-4 py-2.5 text-xs text-muted">{timeAgo(p.updatedAt)}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex justify-end">
                        {star(p)}
                        {actions(p)}
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      )}

      <RenameDialog project={renaming} onClose={() => setRenaming(null)} />
      <Modal open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Delete project?" description={deleting ? `“${deleting.name}” and its generated files will be removed.` : undefined} icon={<Trash2 className="size-4 text-danger" />} className="max-w-md">
        <div className="flex justify-end gap-2 px-5 py-4">
          <Button variant="ghost" onClick={() => setDeleting(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmDelete}>
            <Trash2 className="size-4" /> Delete project
          </Button>
        </div>
      </Modal>
    </section>
  )
}

function RenameDialog({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const [name, setName] = useState('')
  const [lastId, setLastId] = useState<string | null>(null)
  if (project && project.id !== lastId) {
    setLastId(project.id)
    setName(project.name)
  }
  const valid = name.trim().length > 0 && name.trim().length <= 60
  return (
    <Modal open={!!project} onOpenChange={(o) => !o && onClose()} title="Rename project" icon={<Pencil className="size-4" />} className="max-w-md">
      <form
        className="space-y-4 px-5 py-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!project || !valid) return
          renameProject(project.id, name)
          toast.success('Project renamed', { description: name.trim() })
          onClose()
        }}
      >
        <div>
          <label htmlFor="rename" className="mb-1.5 block text-xs font-medium text-muted">
            Project name
          </label>
          <input
            id="rename"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            aria-invalid={!valid}
            className={cn('h-10 w-full rounded-xl border bg-surface-2/50 px-3 text-sm outline-none focus:border-accent/60', valid ? 'border-line' : 'border-danger/60')}
          />
          {!valid && <p className="mt-1 text-xs text-danger">Name can’t be empty.</p>}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!valid}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  )
}
