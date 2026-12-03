import { Group, Panel, Separator, usePanelRef } from 'react-resizable-panels'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Code, Columns2, Download, Eye, FolderTree, LoaderCircle, PanelLeft, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/misc'
import { Segmented } from '@/components/ui/segmented'
import { Tip } from '@/components/ui/tooltip'
import { CodePanel } from '@/components/workspace/CodePanel'
import { useWorkspace, WorkspaceProvider, type ViewMode } from '@/components/workspace/context'
import { Explorer, SOURCE_META } from '@/components/workspace/Explorer'
import { PreviewPanel } from '@/components/workspace/PreviewPanel'
import { useMediaQuery } from '@/lib/hooks'
import { frameworkLabel, stylingLabel } from '@/lib/site/types'
import { openUI, renameProject, useStore } from '@/lib/store'
import { cn, isTypingTarget, modKey } from '@/lib/utils'

const sepCls =
  "relative w-px shrink-0 bg-line transition-colors duration-150 outline-none before:absolute before:inset-y-0 before:-left-1.5 before:-right-1.5 before:content-[''] data-[separator=hover]:bg-accent/60 data-[separator=active]:bg-accent data-[separator=focus]:bg-accent"

export default function Playground() {
  const project = useStore((s) => s.projects.find((p) => p.id === s.activeProjectId) ?? s.projects[0])
  if (!project) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl border border-line bg-surface text-accent">
          <FolderTree className="size-6" />
        </span>
        <h1 className="text-xl font-semibold">No projects yet</h1>
        <p className="max-w-sm text-sm text-muted">Generate your first project from a UI screenshot.</p>
        <Button variant="primary" onClick={() => openUI('newProject')}>
          <Plus className="size-4" /> New project
        </Button>
      </div>
    )
  }
  return (
    <WorkspaceProvider key={project.id} project={project}>
      <Workspace />
    </WorkspaceProvider>
  )
}

function Workspace() {
  const ws = useWorkspace()
  const desktop = useMediaQuery('(min-width: 1024px)')
  const [mode, setMode] = useState<ViewMode>('split')
  const [mobileTab, setMobileTab] = useState<'files' | 'preview' | 'code'>('preview')
  const [explorerOpen, setExplorerOpen] = useState(true)
  const [params, setParams] = useSearchParams()
  const explorerRef = usePanelRef()

  const toggleExplorer = () => {
    const p = explorerRef.current
    if (!p) return setMobileTab('files')
    if (p.isCollapsed()) p.expand()
    else p.collapse()
  }

  useEffect(() => {
    if (params.get('export')) openUI('export')
    if (params.size) setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      const k = e.key.toLowerCase()
      if (k === 'b') {
        e.preventDefault()
        toggleExplorer()
      } else if (k === '\\') {
        e.preventDefault()
        setMode((m) => (m === 'preview' ? 'split' : m === 'split' ? 'code' : 'preview'))
      } else if (k === 'i' && !isTypingTarget(e.target)) {
        e.preventDefault()
        ws.setInspect((v) => !v)
      } else if (k === 'e') {
        e.preventDefault()
        openUI('export')
      } else if (k === 's' && !isTypingTarget(e.target)) {
        e.preventDefault()
        toast.success('All changes saved')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col">
      <TopBar
        mode={mode}
        setMode={setMode}
        explorerOpen={explorerOpen}
        onToggleExplorer={toggleExplorer}
        desktop={desktop}
      />
      {desktop ? (
        <Group orientation="horizontal" className="min-h-0 flex-1">
          <Panel
            id="explorer"
            panelRef={explorerRef}
            defaultSize={264}
            minSize={210}
            maxSize={420}
            collapsible
            collapsedSize={0}
            groupResizeBehavior="preserve-pixel-size"
            onResize={(s) => setExplorerOpen(s.inPixels > 1)}
          >
            <div className="h-full overflow-hidden">
              <Explorer />
            </div>
          </Panel>
          <Separator className={sepCls} />
          <Panel id="main" minSize={380}>
            <div className="h-full">
              {mode === 'split' ? (
                <Group orientation="horizontal" className="h-full">
                  <Panel id="preview" minSize={300}>
                    <div className="h-full">
                      <PreviewPanel />
                    </div>
                  </Panel>
                  <Separator className={sepCls} />
                  <Panel id="code" minSize={300}>
                    <div className="h-full">
                      <CodePanel />
                    </div>
                  </Panel>
                </Group>
              ) : mode === 'preview' ? (
                <PreviewPanel />
              ) : (
                <CodePanel />
              )}
            </div>
          </Panel>
        </Group>
      ) : (
        <>
          <div className="min-h-0 flex-1">
            {mobileTab === 'files' && <Explorer />}
            {mobileTab === 'preview' && <PreviewPanel />}
            {mobileTab === 'code' && <CodePanel />}
          </div>
          <nav aria-label="Workspace panels" className="grid shrink-0 grid-cols-3 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
            {(
              [
                ['files', 'Files', <FolderTree key="f" className="size-4" />],
                ['preview', 'Preview', <Eye key="p" className="size-4" />],
                ['code', 'Code', <Code key="c" className="size-4" />],
              ] as const
            ).map(([id, label, icon]) => (
              <button
                key={id}
                onClick={() => setMobileTab(id)}
                aria-current={mobileTab === id ? 'page' : undefined}
                className={cn('relative flex h-14 flex-col items-center justify-center gap-1 text-[11px]', mobileTab === id ? 'text-fg' : 'text-subtle')}
              >
                {mobileTab === id && <motion.span layoutId="mobile-ws-tab" className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-accent" />}
                {icon}
                {label}
              </button>
            ))}
          </nav>
        </>
      )}
    </div>
  )
}

function TopBar({
  mode,
  setMode,
  explorerOpen,
  onToggleExplorer,
  desktop,
}: {
  mode: ViewMode
  setMode: (m: ViewMode) => void
  explorerOpen: boolean
  onToggleExplorer: () => void
  desktop: boolean
}) {
  const ws = useWorkspace()
  const [name, setName] = useState(ws.project.name)
  const [saving, setSaving] = useState(false)
  const source = SOURCE_META[ws.project.source]

  useEffect(() => setName(ws.project.name), [ws.project.name])
  useEffect(() => {
    setSaving(true)
    const t = setTimeout(() => setSaving(false), 700)
    return () => clearTimeout(t)
  }, [ws.lastSaved, ws.project.config, ws.project.options])

  return (
    <div className="relative flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface px-2.5">
      {desktop && (
        <Tip content={explorerOpen ? 'Hide explorer' : 'Show explorer'} kbd={[modKey, 'B']}>
          <Button size="icon-sm" variant="ghost" aria-label="Toggle explorer" aria-pressed={explorerOpen} onClick={onToggleExplorer}>
            <PanelLeft className="size-4" />
          </Button>
        </Tip>
      )}
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => (name.trim() ? renameProject(ws.project.id, name) : setName(ws.project.name))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          if (e.key === 'Escape') {
            setName(ws.project.name)
            ;(e.target as HTMLInputElement).blur()
          }
        }}
        aria-label="Project name"
        className="h-8 w-40 min-w-0 truncate rounded-md bg-transparent px-2 text-[13px] font-medium outline-none hover:bg-surface-2 focus:bg-surface-2 sm:w-56"
      />
      <Badge className="hidden md:inline-flex">
        {source.icon}
        {source.label}
      </Badge>
      <Badge className="hidden xl:inline-flex">
        {frameworkLabel(ws.project.options.framework)} · {stylingLabel(ws.project.options.styling)}
      </Badge>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={saving ? 's' : 'd'} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="hidden items-center gap-1 text-[11px] text-subtle sm:flex" aria-live="polite">
          {saving ? <LoaderCircle className="size-3 animate-spin" /> : <Check className="size-3 text-success" />}
          {saving ? 'Saving…' : 'Saved'}
        </motion.span>
      </AnimatePresence>

      {desktop && (
        <div className="absolute left-1/2 -translate-x-1/2">
          <Segmented
            label="View mode"
            layoutId="view-mode"
            size="sm"
            value={mode}
            onChange={setMode}
            items={[
              { value: 'preview', label: 'Preview', icon: <Eye /> },
              { value: 'split', label: 'Split', icon: <Columns2 /> },
              { value: 'code', label: 'Code', icon: <Code /> },
            ]}
          />
        </div>
      )}

      <div className="ml-auto flex items-center gap-1.5">
        <Tip content="New project" kbd={[modKey, 'N']}>
          <Button size="icon-sm" variant="ghost" aria-label="New project" onClick={() => openUI('newProject')}>
            <Plus className="size-4" />
          </Button>
        </Tip>
        <Tip content="Export project" kbd={[modKey, 'E']}>
          <Button size="sm" variant="primary" onClick={() => openUI('export')}>
            <Download className="size-3.5" /> Export
          </Button>
        </Tip>
      </div>
    </div>
  )
}
