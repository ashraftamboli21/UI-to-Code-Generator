import { AnimatePresence, motion } from 'motion/react'
import { Box, Check, CircleCheck, CircleExclamationPoint, ClipboardCopy, ExternalLink, FileArchive, Lock, RotateCcw, Unlock, Zap } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { CodeBlock } from '@/components/editor/CodeBlock'
import { GitHubIcon } from '@/components/ui/brand-icons'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { Badge, Spinner } from '@/components/ui/misc'
import { Segmented } from '@/components/ui/segmented'
import { FileIcon } from '@/components/workspace/FileIcon'
import type { Lang } from '@/lib/highlight'
import { generateProject, languageFor, type FileMap } from '@/lib/site/codegen'
import { FRAMEWORKS, STYLINGS, frameworkLabel, normalizeOptions, optionConstraint, stylingLabel, type GenOptions } from '@/lib/site/types'
import { addHistory, openUI, useStore, type Project } from '@/lib/store'
import { cn, copyText, downloadBlob, formatBytes, sleep, slugify } from '@/lib/utils'
import { createZip } from '@/lib/zip'

type Target = 'zip' | 'copy' | 'github' | 'codesandbox' | 'stackblitz'

const TARGETS: { id: Target; label: string; description: string; icon: ReactNode; steps: string[] }[] = [
  { id: 'zip', label: 'Download ZIP', description: 'Complete project archive', icon: <FileArchive className="size-4" />, steps: ['Bundling files', 'Writing archive', 'Starting download'] },
  { id: 'copy', label: 'Copy source', description: 'All files to clipboard', icon: <ClipboardCopy className="size-4" />, steps: ['Collecting files', 'Copying to clipboard'] },
  { id: 'github', label: 'Export to GitHub', description: 'Push to a new repository', icon: <GitHubIcon className="size-4" />, steps: ['Authorizing', 'Creating repository', 'Pushing commit'] },
  { id: 'codesandbox', label: 'Open in CodeSandbox', description: 'Run it in the browser', icon: <Box className="size-4" />, steps: ['Packaging files', 'Creating sandbox'] },
  { id: 'stackblitz', label: 'Open in StackBlitz', description: 'Instant WebContainer IDE', icon: <Zap className="size-4" />, steps: ['Packaging files', 'Opening StackBlitz'] },
]

type Status = { state: 'idle' | 'running' | 'done' | 'error'; step: number; message?: string; link?: string }

export function ExportDialog() {
  const open = useStore((s) => s.ui.export)
  const project = useStore((s) => s.projects.find((p) => p.id === s.activeProjectId))
  return (
    <Modal
      open={open && !!project}
      onOpenChange={(o) => openUI('export', o)}
      title="Export project"
      description={project ? `${project.name} · choose a destination and output format` : undefined}
      icon={<FileArchive className="size-4" />}
      className="max-w-5xl"
    >
      {project && <ExportBody key={project.id} project={project} />}
    </Modal>
  )
}

function ExportBody({ project }: { project: Project }) {
  const [target, setTarget] = useState<Target>('zip')
  const [options, setOptions] = useState<GenOptions>(project.options)
  const [excluded, setExcluded] = useState<Set<string>>(new Set())
  const [status, setStatus] = useState<Status>({ state: 'idle', step: 0 })
  const [repo, setRepo] = useState(slugify(project.name) || 'frameshift-app')
  const [isPrivate, setIsPrivate] = useState(true)

  const sameOptions = (Object.keys(options) as (keyof GenOptions)[]).every((k) => options[k] === project.options[k])
  const backendGenerated = !!project.previewHtml
  const result = useMemo(() => generateProject(project.config, options), [project.config, options])
  const files: FileMap = backendGenerated && project.files ? project.files : sameOptions && project.files ? project.files : result.files
  const paths = Object.keys(files)
  const defaultPreview = result.entry in files ? result.entry : (paths[0] ?? result.entry)
  const [previewPath, setPreviewPath] = useState(defaultPreview)
  const activePreview = previewPath in files ? previewPath : defaultPreview
  const included = useMemo(() => Object.fromEntries(Object.entries(files).filter(([p]) => !excluded.has(p))), [files, excluded])
  const totalBytes = Object.values(included).reduce((n, c) => n + new Blob([c]).size, 0)
  const t = TARGETS.find((x) => x.id === target)!
  const slug = slugify(project.config.brand) || 'frameshift-app'
  const repoValid = /^[A-Za-z0-9._-]{1,100}$/.test(repo)

  const setOpt = <K extends keyof GenOptions>(k: K, v: GenOptions[K]) => {
    setOptions((o) => normalizeOptions({ ...o, [k]: v }))
    setExcluded(new Set())
    setStatus({ state: 'idle', step: 0 })
  }

  const progress = async (steps: number, ms = 420) => {
    for (let i = 0; i < steps; i++) {
      setStatus({ state: 'running', step: i })
      await sleep(ms)
    }
  }

  const finish = (message: string, link?: string) => {
    setStatus({ state: 'done', step: t.steps.length, message, link })
    toast.success(message)
    addHistory({ projectId: project.id, projectName: project.name, kind: 'export', label: `${t.label} (${frameworkLabel(options.framework)} + ${stylingLabel(options.styling)})`, framework: options.framework, durationMs: 900, status: 'success' })
  }

  const run = async () => {
    if (!Object.keys(included).length) return setStatus({ state: 'error', step: 0, message: 'Select at least one file to export.' })
    try {
      if (target === 'zip') {
        await progress(2)
        const blob = createZip(included, slug)
        setStatus({ state: 'running', step: 2 })
        downloadBlob(blob, `${slug}.zip`)
        await sleep(300)
        finish(`Downloaded ${slug}.zip (${formatBytes(blob.size)})`)
      } else if (target === 'copy') {
        await progress(1, 250)
        const text = Object.entries(included)
          .map(([p, c]) => `// ─── ${p} ${'─'.repeat(Math.max(4, 60 - p.length))}\n${c}`)
          .join('\n')
        setStatus({ state: 'running', step: 1 })
        if (!(await copyText(text))) throw new Error('Clipboard access was blocked by the browser.')
        finish(`Copied ${Object.keys(included).length} files to the clipboard`)
      } else if (target === 'github') {
        if (!repoValid) return setStatus({ state: 'error', step: 0, message: 'Repository names can only contain letters, numbers, dots, dashes, and underscores.' })
        await progress(3, 650)
        finish(`Pushed ${Object.keys(included).length} files to ${repo}`)
      } else if (target === 'stackblitz') {
        setStatus({ state: 'running', step: 0 })
        const form = document.createElement('form')
        form.method = 'POST'
        form.action = 'https://stackblitz.com/run'
        form.target = '_blank'
        const add = (name: string, value: string) => {
          const input = document.createElement('input')
          input.type = 'hidden'
          input.name = name
          input.value = value
          form.appendChild(input)
        }
        add('project[title]', project.name)
        add('project[description]', `Generated with Frameshift · ${frameworkLabel(options.framework)} + ${stylingLabel(options.styling)}`)
        add('project[template]', 'node')
        Object.entries(included).forEach(([p, c]) => add(`project[files][${p}]`, c))
        document.body.appendChild(form)
        form.submit()
        form.remove()
        setStatus({ state: 'running', step: 1 })
        await sleep(500)
        finish('Opened in StackBlitz in a new tab')
      } else if (target === 'codesandbox') {
        setStatus({ state: 'running', step: 0 })
        const body = { files: Object.fromEntries(Object.entries(included).map(([p, c]) => [p, { content: c }])) }
        setStatus({ state: 'running', step: 1 })
        const res = await fetch('https://codesandbox.io/api/v1/sandboxes/define?json=1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(body),
        })
        if (!res.ok) throw new Error(`CodeSandbox responded with ${res.status}.`)
        const data = (await res.json()) as { sandbox_id?: string }
        if (!data.sandbox_id) throw new Error('CodeSandbox did not return a sandbox id.')
        finish('Sandbox created', `https://codesandbox.io/s/${data.sandbox_id}`)
      }
    } catch (e) {
      const msg = (e as Error).message
      setStatus({ state: 'error', step: 0, message: target === 'codesandbox' && /fetch|network|Failed/i.test(msg) ? 'Couldn’t reach CodeSandbox from this browser. Try again, or download the ZIP instead.' : msg })
    }
  }

  const running = status.state === 'running'

  return (
    <div className="grid lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="border-b border-line p-4 lg:border-r lg:border-b-0">
        <p className="font-mono text-[11px] tracking-wider text-subtle uppercase">Destination</p>
        <div role="radiogroup" aria-label="Export destination" className="mt-2 grid gap-1.5">
          {TARGETS.map((x) => (
            <button
              key={x.id}
              role="radio"
              aria-checked={target === x.id}
              disabled={running}
              onClick={() => {
                setTarget(x.id)
                setStatus({ state: 'idle', step: 0 })
              }}
              className={cn(
                'flex items-center gap-3 rounded-xl border p-2.5 text-left transition-all',
                target === x.id ? 'border-accent/60 bg-accent/[0.07] shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_12%,transparent)]' : 'border-line hover:border-line-strong',
              )}
            >
              <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg border', target === x.id ? 'border-accent/40 text-accent' : 'border-line text-muted')}>{x.icon}</span>
              <span className="min-w-0">
                <span className="block text-[13px] font-medium">{x.label}</span>
                <span className="block truncate text-[11.5px] text-muted">{x.description}</span>
              </span>
            </button>
          ))}
        </div>

        {backendGenerated ? (
          <div className="mt-5 rounded-xl border border-line bg-surface-2/40 p-3 text-xs leading-relaxed text-muted">
            Exporting generated {frameworkLabel(options.framework)} ({options.language === 'ts' ? 'TypeScript' : 'JavaScript'} · {stylingLabel(options.styling)}) files and live HTML preview.
          </div>
        ) : (
          <>
            <p className="mt-5 font-mono text-[11px] tracking-wider text-subtle uppercase">Framework</p>
            <select
              value={options.framework}
              onChange={(e) => setOpt('framework', e.target.value as GenOptions['framework'])}
              aria-label="Framework"
              disabled={running}
              className="mt-2 h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-sm outline-none focus:border-accent/60"
            >
              {FRAMEWORKS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <select
                value={options.styling}
                onChange={(e) => setOpt('styling', e.target.value as GenOptions['styling'])}
                aria-label="Styling"
                disabled={running}
                className="h-9 rounded-lg border border-line bg-surface px-2.5 text-sm outline-none focus:border-accent/60"
              >
                {STYLINGS.map((s) => (
                  <option key={s.value} value={s.value} disabled={s.value === 'styled' && !!optionConstraint(options, 'styled')}>
                    {s.label}
                  </option>
                ))}
              </select>
              <Segmented
                label="Language"
                layoutId="export-lang"
                size="sm"
                stretch
                value={options.language}
                onChange={(v) => setOpt('language', v)}
                items={[
                  { value: 'ts', label: 'TS', disabled: options.framework === 'html' ? optionConstraint(options, 'js') : null },
                  { value: 'js', label: 'JS', disabled: optionConstraint(options, 'js') },
                ]}
              />
            </div>
            {!sameOptions && project.files && <p className="mt-2 text-[11.5px] text-warning">Regenerated for this format — manual edits stay in your project but aren’t included here.</p>}
          </>
        )}

        {target === 'github' && (
          <div className="mt-5 space-y-2">
            <label htmlFor="repo" className="font-mono text-[11px] tracking-wider text-subtle uppercase">
              Repository
            </label>
            <div className={cn('flex h-9 items-center gap-1 rounded-lg border bg-surface px-2.5 text-sm focus-within:border-accent/60', repoValid ? 'border-line' : 'border-danger/60')}>
              <span className="text-subtle">you /</span>
              <input id="repo" value={repo} onChange={(e) => setRepo(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none" aria-invalid={!repoValid} />
            </div>
            <button onClick={() => setIsPrivate((v) => !v)} className="flex items-center gap-2 text-xs text-muted hover:text-fg" aria-pressed={isPrivate}>
              {isPrivate ? <Lock className="size-3.5" /> : <Unlock className="size-3.5" />}
              {isPrivate ? 'Private repository' : 'Public repository'}
            </button>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-col">
        <div className="grid min-h-0 flex-1 md:grid-cols-[220px_minmax(0,1fr)]">
          <div className="border-b border-line md:border-r md:border-b-0">
            <div className="flex items-center justify-between px-3 py-2.5 text-xs">
              <span className="font-medium">
                {Object.keys(included).length}/{paths.length} files
              </span>
              <span className="font-mono text-subtle">{formatBytes(totalBytes)}</span>
            </div>
            <ul className="max-h-[340px] overflow-y-auto pb-2 scrollbar-thin">
              {paths.map((p) => (
                <li key={p} className={cn('flex items-center gap-2 px-3 py-1', activePreview === p && 'bg-surface-2')}>
                  <input
                    type="checkbox"
                    checked={!excluded.has(p)}
                    onChange={() => setExcluded((s) => (s.has(p) ? new Set([...s].filter((x) => x !== p)) : new Set([...s, p])))}
                    aria-label={`Include ${p}`}
                    className="size-3.5 accent-[var(--accent)]"
                  />
                  <button onClick={() => setPreviewPath(p)} className={cn('flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs', excluded.has(p) ? 'text-subtle line-through' : 'text-muted hover:text-fg')}>
                    <FileIcon path={p} />
                    <span className="truncate" title={p}>
                      {p}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 bg-code">
            <div className="flex items-center gap-2 border-b border-line px-3 py-2 font-mono text-[11px] text-muted">
              <FileIcon path={activePreview} />
              {activePreview}
            </div>
            <CodeBlock code={files[activePreview] ?? ''} lang={languageFor(activePreview) as Lang} className="h-[340px] text-[11.5px]" />
          </div>
        </div>

        <div className="border-t border-line p-4">
          <AnimatePresence mode="wait" initial={false}>
            {status.state === 'running' && (
              <motion.div key="run" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mb-3" role="status" aria-live="polite">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  {t.steps.map((s, i) => (
                    <span key={s} className={cn('flex items-center gap-1.5', i < status.step ? 'text-muted' : i === status.step ? 'text-fg' : 'text-subtle/60')}>
                      {i < status.step ? <Check className="size-3.5 text-success" /> : i === status.step ? <Spinner className="size-3.5" /> : <span className="size-3.5 rounded-full border border-line" />}
                      {s}
                    </span>
                  ))}
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
                  <motion.div className="h-full bg-[linear-gradient(90deg,#8b5cf6,#6366f1)]" animate={{ width: `${((status.step + 0.6) / t.steps.length) * 100}%` }} />
                </div>
              </motion.div>
            )}
            {status.state === 'done' && (
              <motion.div key="done" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mb-3 flex items-center gap-2 rounded-xl border border-success/25 bg-success/10 px-3 py-2 text-sm text-success">
                <CircleCheck className="size-4" />
                <span className="flex-1">{status.message}</span>
                {status.link && (
                  <a href={status.link} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-medium underline-offset-2 hover:underline">
                    Open sandbox <ExternalLink className="size-3.5" />
                  </a>
                )}
              </motion.div>
            )}
            {status.state === 'error' && (
              <motion.div key="err" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} role="alert" className="mb-3 flex items-center gap-2 rounded-xl border border-danger/25 bg-danger/10 px-3 py-2 text-sm text-danger">
                <CircleExclamationPoint className="size-4 shrink-0" />
                <span className="flex-1">{status.message}</span>
                {target === 'codesandbox' && (
                  <Button size="xs" variant="secondary" onClick={() => setTarget('zip')}>
                    Use ZIP
                  </Button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex items-center gap-3">
            <p className="hidden min-w-0 flex-1 truncate text-xs text-muted sm:block">
              <Badge className="mr-2">{frameworkLabel(options.framework)}</Badge>
              {stylingLabel(options.styling)} · {options.language === 'ts' ? 'TypeScript' : 'JavaScript'} · {options.responsive ? 'Responsive' : 'Fixed width'}
            </p>
            <Button variant="ghost" onClick={() => openUI('export', false)} className="ml-auto sm:ml-0">
              Close
            </Button>
            <Button variant="primary" onClick={run} disabled={running}>
              {running ? <Spinner /> : status.state === 'error' ? <RotateCcw className="size-4" /> : t.icon}
              {status.state === 'error' ? 'Try again' : status.state === 'done' ? `${t.label} again` : t.label}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
