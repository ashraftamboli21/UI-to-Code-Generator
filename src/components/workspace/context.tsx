import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { languageFor, generateProject, type CodegenResult, type FileMap } from '@/lib/site/codegen'
import { lint, type Problem } from '@/lib/lint'
import type { Lang } from '@/lib/highlight'
import { updateProject, type Project } from '@/lib/store'
import type { SiteConfig } from '@/lib/site/types'

export type ViewMode = 'preview' | 'split' | 'code'
export type Selection = { node: string; component: string } | null

type WorkspaceValue = {
  project: Project
  generated: CodegenResult
  files: FileMap
  paths: string[]
  activePath: string | null
  openTabs: string[]
  openFile: (path: string, line?: number) => void
  closeTab: (path: string) => void
  setFile: (path: string, content: string) => void
  reveal: { path: string; line: number; nonce: number } | null
  problems: Record<string, Problem[]>
  modified: Set<string>
  previewConfig: SiteConfig
  previewBroken: { path: string; count: number } | null
  selected: Selection
  select: (sel: Selection) => void
  jumpToNode: (node: string) => void
  inspect: boolean
  setInspect: (v: boolean | ((v: boolean) => boolean)) => void
  lastSaved: number
}

const Ctx = createContext<WorkspaceValue | null>(null)

const textOf = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Reads the visible headline/subheadline back out of the entry file so manual edits show up live. */
function parseOverrides(content: string | undefined): Partial<SiteConfig> {
  if (!content) return {}
  const h1 = content.match(/<(h1|HeroTitle|OverviewTitle|AuthTitle)\b[^>]*>([\s\S]*?)<\/\1>/)
  const out: Partial<SiteConfig> = {}
  if (h1 && !h1[2].includes('{')) {
    const t = textOf(h1[2])
    if (t) out.headline = t
    const after = content.slice((h1.index ?? 0) + h1[0].length)
    const p = after.match(/<(p|HeroSubtitle|OverviewSubtitle|AuthSubtitle)\b[^>]*>([\s\S]*?)<\/\1>/)
    if (p && !p[2].includes('{')) {
      const st = textOf(p[2])
      if (st) out.subheadline = st
    }
  }
  return out
}

export function WorkspaceProvider({ project, children }: { project: Project; children: ReactNode }) {
  const generated = useMemo(() => generateProject(project.config, project.options), [project.config, project.options])
  const files = project.files ?? generated.files
  const paths = useMemo(() => Object.keys(files), [files])
  const defaultFile = useMemo(() => {
    if (generated.entry in files) return generated.entry
    return paths.find((p) => p !== 'detections.json' && p !== 'index.html') ?? paths[0] ?? null
  }, [generated.entry, files, paths])
  const [openTabs, setOpenTabs] = useState<string[]>(() => (defaultFile ? [defaultFile] : []))
  const [activePath, setActivePath] = useState<string | null>(defaultFile)
  const [reveal, setReveal] = useState<{ path: string; line: number; nonce: number } | null>(null)
  const [selected, setSelected] = useState<Selection>(null)
  const [inspect, setInspect] = useState(false)
  const [lastSaved, setLastSaved] = useState(project.updatedAt)

  // Keep tabs valid when the file set changes (e.g. framework or language switch).
  const validTabs = openTabs.filter((p) => p in files)
  const tabs = validTabs.length ? validTabs : defaultFile ? [defaultFile] : []
  const active = activePath && activePath in files ? activePath : (tabs[0] ?? null)

  const problems = useMemo(() => {
    const out: Record<string, Problem[]> = {}
    for (const [p, c] of Object.entries(files)) {
      const list = lint(c, languageFor(p) as Lang)
      if (list.length) out[p] = list
    }
    return out
  }, [files])

  const modified = useMemo(() => new Set(paths.filter((p) => generated.files[p] !== undefined && generated.files[p] !== files[p])), [paths, files, generated.files])

  const entryPath = generated.entry
  const previewBroken = problems[entryPath] ? { path: entryPath, count: problems[entryPath].length } : null
  const previewConfig = useMemo(
    () => (previewBroken ? project.config : { ...project.config, ...parseOverrides(files[entryPath]) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.config, files[entryPath], !!previewBroken],
  )

  const openFile = useCallback(
    (path: string, line?: number) => {
      setOpenTabs((t) => (t.includes(path) ? t : [...t.filter((p) => p in files), path]))
      setActivePath(path)
      if (line) setReveal({ path, line, nonce: Date.now() })
    },
    [files],
  )

  const closeTab = useCallback(
    (path: string) => {
      setOpenTabs((t) => {
        const next = t.filter((p) => p !== path)
        if (active === path) setActivePath(next[Math.max(0, t.indexOf(path) - 1)] ?? null)
        return next
      })
    },
    [active],
  )

  const setFile = useCallback(
    (path: string, content: string) => {
      updateProject(project.id, { files: { ...files, [path]: content } })
      setLastSaved(Date.now())
    },
    [files, project.id],
  )

  const jumpToNode = useCallback(
    (node: string) => {
      const loc = generated.sourceMap[node]
      if (loc && loc.path in files) openFile(loc.path, loc.line)
    },
    [generated.sourceMap, files, openFile],
  )

  const value: WorkspaceValue = {
    project,
    generated,
    files,
    paths,
    activePath: active,
    openTabs: tabs,
    openFile,
    closeTab,
    setFile,
    reveal,
    problems,
    modified,
    previewConfig,
    previewBroken,
    selected,
    select: setSelected,
    jumpToNode,
    inspect,
    setInspect,
    lastSaved,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useWorkspace() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider')
  return ctx
}

export function fileName(path: string) {
  return path.split('/').pop() ?? path
}
