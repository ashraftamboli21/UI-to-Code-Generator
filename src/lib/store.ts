import { useSyncExternalStore } from 'react'
import { presetConfig, type PresetId } from './site/presets'
import type { FileMap } from './site/codegen'
import type { Framework, GenOptions, SiteConfig } from './site/types'
import { uid } from './utils'

export type InputKind = 'screenshot' | 'figma' | 'sketch' | 'prompt' | 'template'

export type Project = {
  id: string
  name: string
  source: InputKind
  createdAt: number
  updatedAt: number
  favorite: boolean
  config: SiteConfig
  options: GenOptions
  /** Manually edited or AI-modified files; null means "use freshly generated output". */
  files: FileMap | null
  /** Files returned by the connected backend, previewed directly instead of the local mock. */
  previewHtml?: string
  generations: number
  templateId?: string
  prompt?: string
}

export type HistoryEntry = {
  id: string
  projectId: string
  projectName: string
  kind: 'generate' | 'edit' | 'export'
  label: string
  framework: Framework
  at: number
  durationMs: number
  status: 'success' | 'failed'
}

export type Plan = 'Free' | 'Pro' | 'Team'
export type User = { name: string; email: string }

export type UIKey = 'command' | 'signIn' | 'export' | 'shortcuts' | 'newProject' | 'demo'

export type AppState = {
  user: User | null
  plan: Plan
  credits: { used: number; total: number }
  projects: Project[]
  activeProjectId: string
  history: HistoryEntry[]
  savedTemplates: string[]
  /** Uploaded design images keyed by project id (kept in memory only). */
  uploads: Record<string, string>
  ui: Record<UIKey, boolean>
}

const STORAGE_KEY = 'frameshift:state:v1'

export const PLAN_CREDITS: Record<Plan, number> = { Free: 50, Pro: 1000, Team: 5000 }

const SEED_PROJECT_IDS = new Set(['p_aurora', 'p_pulse', 'p_roastery', 'p_keystone', 'p_ledger', 'p_studio'])

function initialState(): AppState {
  return {
    user: null,
    plan: 'Free',
    credits: { used: 0, total: PLAN_CREDITS.Free },
    projects: [],
    activeProjectId: '',
    history: [],
    savedTemplates: [],
    uploads: {},
    ui: { command: false, signIn: false, export: false, shortcuts: false, newProject: false, demo: false },
  }
}

function load(): AppState {
  const base = initialState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    const saved = JSON.parse(raw) as Partial<AppState>
    const projects = Array.isArray(saved.projects)
      ? saved.projects.filter((p) => p && !SEED_PROJECT_IDS.has(p.id) && p.source !== 'template')
      : []
    const validIds = new Set(projects.map((p) => p.id))
    const history = Array.isArray(saved.history)
      ? saved.history.filter(
          (h) =>
            h &&
            h.kind !== 'edit' &&
            !SEED_PROJECT_IDS.has(h.projectId) &&
            !/template/i.test(h.label) &&
            (h.projectId === '' || validIds.has(h.projectId)),
        )
      : []
    return {
      ...base,
      ...saved,
      projects,
      history,
      savedTemplates: [],
      activeProjectId: projects.some((p) => p.id === saved.activeProjectId) ? saved.activeProjectId! : (projects[0]?.id ?? ''),
      uploads: {},
      ui: base.ui,
    }
  } catch {
    return base
  }
}

let state: AppState = load()
const listeners = new Set<() => void>()
let persistTimer: ReturnType<typeof setTimeout> | undefined

function persist() {
  clearTimeout(persistTimer)
  persistTimer = setTimeout(() => {
    try {
      const { uploads: _uploads, ui: _ui, ...rest } = state
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rest))
    } catch {
      // Storage can be full or unavailable (private mode); the app keeps working in memory.
    }
  }, 300)
}

export function getState() {
  return state
}

export function setState(updater: (s: AppState) => Partial<AppState>) {
  state = { ...state, ...updater(state) }
  persist()
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Select a stable slice of state. Derive filtered/mapped values with useMemo in the component. */
export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  )
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export function openUI(key: UIKey, open = true) {
  setState((s) => ({ ui: { ...s.ui, [key]: open } }))
}

export function creditsLeft() {
  return state.credits.total - state.credits.used
}

export function consumeCredits(amount: number) {
  if (creditsLeft() < amount) return false
  setState((s) => ({ credits: { ...s.credits, used: s.credits.used + amount } }))
  return true
}

export function addHistory(entry: Omit<HistoryEntry, 'id' | 'at'> & { at?: number }) {
  setState((s) => ({ history: [{ id: uid('h'), at: Date.now(), ...entry }, ...s.history].slice(0, 80) }))
}

type NewProject = {
  name: string
  source: InputKind
  config: SiteConfig
  options: GenOptions
  prompt?: string
  templateId?: string
  upload?: string
  durationMs?: number
  label?: string
  files?: FileMap
  previewHtml?: string
}

export function createProject(input: NewProject) {
  const now = Date.now()
  const project: Project = {
    id: uid('p'),
    name: input.name,
    source: input.source,
    createdAt: now,
    updatedAt: now,
    favorite: false,
    config: input.config,
    options: input.options,
    files: input.files ?? null,
    generations: 1,
    prompt: input.prompt,
    templateId: input.templateId,
    previewHtml: input.previewHtml,
  }
  setState((s) => ({
    projects: [project, ...s.projects],
    activeProjectId: project.id,
    uploads: input.upload ? { ...s.uploads, [project.id]: input.upload } : s.uploads,
  }))
  addHistory({
    projectId: project.id,
    projectName: project.name,
    kind: 'generate',
    label: input.label ?? 'Generated project',
    framework: input.options.framework,
    durationMs: input.durationMs ?? 0,
    status: 'success',
  })
  return project.id
}

export function updateProject(id: string, patch: Partial<Project>) {
  setState((s) => ({
    projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: Date.now() } : p)),
  }))
}

export function renameProject(id: string, name: string) {
  const trimmed = name.trim()
  if (trimmed) updateProject(id, { name: trimmed })
}

export function toggleFavorite(id: string) {
  const p = state.projects.find((x) => x.id === id)
  if (p) updateProject(id, { favorite: !p.favorite })
}

export function duplicateProject(id: string) {
  const p = state.projects.find((x) => x.id === id)
  if (!p) return null
  const copy: Project = { ...structuredClone(p), id: uid('p'), name: `${p.name} (copy)`, createdAt: Date.now(), updatedAt: Date.now(), favorite: false }
  setState((s) => {
    const idx = s.projects.findIndex((x) => x.id === id)
    const projects = [...s.projects]
    projects.splice(idx + 1, 0, copy)
    return { projects, uploads: s.uploads[id] ? { ...s.uploads, [copy.id]: s.uploads[id] } : s.uploads }
  })
  return copy.id
}

export function deleteProject(id: string) {
  setState((s) => {
    const projects = s.projects.filter((p) => p.id !== id)
    return {
      projects,
      activeProjectId: s.activeProjectId === id ? (projects[0]?.id ?? '') : s.activeProjectId,
    }
  })
}

export function restoreProject(project: Project, index: number) {
  setState((s) => {
    const projects = [...s.projects]
    projects.splice(Math.min(index, projects.length), 0, project)
    return { projects }
  })
}

export function setActiveProject(id: string) {
  setState(() => ({ activeProjectId: id }))
}

export function toggleSavedTemplate(id: string) {
  setState((s) => ({
    savedTemplates: s.savedTemplates.includes(id) ? s.savedTemplates.filter((t) => t !== id) : [...s.savedTemplates, id],
  }))
}

const TOKEN_KEY = 'frameshift:token:v1'

export function signIn(user: User, token?: string) {
  if (token) {
    try {
      localStorage.setItem(TOKEN_KEY, token)
    } catch {}
  }
  setState(() => ({ user }))
}

export function signOut() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {}
  setState(() => ({ user: null }))
}

export function changePlan(plan: Plan) {
  setState((s) => ({ plan, credits: { used: Math.min(s.credits.used, PLAN_CREDITS[plan]), total: PLAN_CREDITS[plan] } }))
}
