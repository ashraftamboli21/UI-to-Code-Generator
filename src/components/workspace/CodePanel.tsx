import { AnimatePresence, motion } from 'motion/react'
import { AlignLeft, Check, ChevronRight, CircleCheck, CircleExclamationPoint, Copy, Download, Lightbulb, Redo2, Undo2, X, FileCode } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CodeEditor } from '@/components/editor/CodeEditor'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/misc'
import { Tip } from '@/components/ui/tooltip'
import { streamText } from '@/lib/ai'
import { explainFile, type Explanation } from '@/lib/explain'
import { formatCode } from '@/lib/format'
import type { Lang } from '@/lib/highlight'
import { languageFor } from '@/lib/site/codegen'
import { cn, copyText, downloadBlob, modKey } from '@/lib/utils'
import { fileName, useWorkspace } from './context'
import { FileIcon } from './FileIcon'

const LANG_LABEL: Record<string, string> = { tsx: 'TypeScript JSX', ts: 'TypeScript', js: 'JavaScript', css: 'CSS', scss: 'SCSS', html: 'HTML', vue: 'Vue', json: 'JSON' }

type History = { past: string[]; future: string[]; lastPush: number }

export function CodePanel() {
  const ws = useWorkspace()
  const path = ws.activePath
  const content = path ? ws.files[path] : ''
  const lang = (path ? languageFor(path) : 'tsx') as Lang
  const [cursor, setCursor] = useState({ line: 1, col: 1 })
  const [showProblems, setShowProblems] = useState(false)
  const [explainOpen, setExplainOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const history = useRef<Record<string, History>>({})
  const [, force] = useState(0)
  const problems = path ? (ws.problems[path] ?? []) : []
  const totalProblems = Object.values(ws.problems).reduce((n, l) => n + l.length, 0)
  const hist = path ? history.current[path] : undefined

  const change = useCallback(
    (next: string, coalesce = true) => {
      if (!path) return
      const h = (history.current[path] ??= { past: [], future: [], lastPush: 0 })
      const now = Date.now()
      if (!coalesce || now - h.lastPush > 700) {
        h.past.push(ws.files[path])
        if (h.past.length > 200) h.past.shift()
        h.lastPush = now
      }
      h.future = []
      ws.setFile(path, next)
      force((n) => n + 1)
    },
    [path, ws],
  )

  const undo = useCallback(() => {
    if (!path) return
    const h = history.current[path]
    const prev = h?.past.pop()
    if (prev === undefined) return
    h.future.push(ws.files[path])
    h.lastPush = 0
    ws.setFile(path, prev)
    force((n) => n + 1)
  }, [path, ws])

  const redo = useCallback(() => {
    if (!path) return
    const h = history.current[path]
    const next = h?.future.pop()
    if (next === undefined) return
    h.past.push(ws.files[path])
    ws.setFile(path, next)
    force((n) => n + 1)
  }, [path, ws])

  const format = useCallback(() => {
    if (!path) return
    const out = formatCode(content, lang)
    if (out === content) return toast('Already formatted', { description: fileName(path) })
    change(out, false)
    toast.success('Document formatted', { description: fileName(path) })
  }, [path, content, lang, change])

  const copy = async () => {
    if (!(await copyText(content))) return toast.error('Couldn’t access the clipboard')
    setCopied(true)
    toast.success(`Copied ${fileName(path!)}`)
    setTimeout(() => setCopied(false), 1500)
  }

  const download = () => {
    downloadBlob(new Blob([content], { type: 'text/plain;charset=utf-8' }), fileName(path!))
    toast.success(`Downloaded ${fileName(path!)}`)
  }

  const save = () => toast.success('All changes saved', { description: 'Projects autosave locally as you type.' })

  return (
    <div className="flex h-full min-h-0 flex-col bg-code">
      <div className="no-scrollbar flex h-10 shrink-0 items-end overflow-x-auto border-b border-line bg-surface" role="tablist" aria-label="Open files">
        {ws.openTabs.map((p) => {
          const active = p === path
          return (
            <div
              key={p}
              role="tab"
              aria-selected={active}
              tabIndex={0}
              onClick={() => ws.openFile(p)}
              onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && ws.openFile(p)}
              onAuxClick={(e) => e.button === 1 && ws.closeTab(p)}
              className={cn(
                'group relative flex h-full shrink-0 cursor-pointer items-center gap-2 border-r border-line pr-2 pl-3 text-[12.5px] transition-colors outline-none focus-visible:bg-surface-2',
                active ? 'bg-code text-fg' : 'text-muted hover:text-fg',
              )}
            >
              {active && <motion.span layoutId="code-tab" className="absolute inset-x-0 top-0 h-0.5 bg-accent" />}
              <FileIcon path={p} />
              <span className={cn(ws.problems[p] && 'text-danger')}>{fileName(p)}</span>
              <button
                aria-label={`Close ${fileName(p)}`}
                onClick={(e) => {
                  e.stopPropagation()
                  ws.closeTab(p)
                }}
                className="relative flex size-4 items-center justify-center rounded text-subtle hover:bg-surface-2 hover:text-fg"
              >
                {ws.modified.has(p) && <span className="absolute size-1.5 rounded-full bg-warning group-hover:opacity-0" />}
                <X className={cn('size-3', ws.modified.has(p) ? 'opacity-0 group-hover:opacity-100' : active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100')} />
              </button>
            </div>
          )
        })}
      </div>

      {path ? (
        <>
          <div className="flex h-9 shrink-0 items-center gap-1 border-b border-line/70 px-2.5">
            <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1 truncate font-mono text-[11px] text-subtle">
              {path.split('/').map((seg, i, arr) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="size-3" />}
                  <span className={i === arr.length - 1 ? 'text-muted' : undefined}>{seg}</span>
                </span>
              ))}
            </nav>
            <Tip content="Explain this file">
              <Button size="xs" variant="ghost" aria-pressed={explainOpen} onClick={() => setExplainOpen((v) => !v)} className={cn(explainOpen && 'bg-accent/15 text-accent hover:bg-accent/20 hover:text-accent')}>
                <Lightbulb className="size-3.5" /> <span className="hidden xl:inline">Explain</span>
              </Button>
            </Tip>
            <Tip content="Format document" kbd={[modKey, '⇧', 'F']}>
              <Button size="icon-xs" variant="ghost" aria-label="Format document" onClick={format}>
                <AlignLeft className="size-3.5" />
              </Button>
            </Tip>
            <Tip content="Undo" kbd={[modKey, 'Z']}>
              <Button size="icon-xs" variant="ghost" aria-label="Undo" onClick={undo} disabled={!hist?.past.length}>
                <Undo2 className="size-3.5" />
              </Button>
            </Tip>
            <Tip content="Redo" kbd={[modKey, '⇧', 'Z']}>
              <Button size="icon-xs" variant="ghost" aria-label="Redo" onClick={redo} disabled={!hist?.future.length}>
                <Redo2 className="size-3.5" />
              </Button>
            </Tip>
            <Tip content="Copy file">
              <Button size="icon-xs" variant="ghost" aria-label="Copy file" onClick={copy}>
                {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
              </Button>
            </Tip>
            <Tip content="Download file">
              <Button size="icon-xs" variant="ghost" aria-label="Download file" onClick={download}>
                <Download className="size-3.5" />
              </Button>
            </Tip>
          </div>

          <div className="relative flex min-h-0 flex-1">
            <div className="min-w-0 flex-1">
              <CodeEditor
                key={path}
                value={content}
                onChange={(v) => change(v)}
                lang={lang}
                ariaLabel={`Code editor: ${fileName(path)}`}
                problems={problems}
                reveal={ws.reveal?.path === path ? ws.reveal : null}
                onCursor={(line, col) => setCursor({ line, col })}
                onUndo={undo}
                onRedo={redo}
                onFormat={format}
                onSave={save}
              />
            </div>
            <AnimatePresence>{explainOpen && <ExplainDrawer path={path} content={content} onClose={() => setExplainOpen(false)} />}</AnimatePresence>
          </div>

          <AnimatePresence initial={false}>
            {showProblems && (
              <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="shrink-0 overflow-hidden border-t border-line bg-surface">
                <div className="max-h-40 overflow-y-auto py-1 scrollbar-thin">
                  {totalProblems === 0 ? (
                    <p className="flex items-center gap-2 px-3 py-2 text-xs text-muted">
                      <CircleCheck className="size-3.5 text-success" /> No problems detected in the workspace.
                    </p>
                  ) : (
                    Object.entries(ws.problems).map(([p, list]) =>
                      list.map((pr, i) => (
                        <button key={p + i} onClick={() => ws.openFile(p, pr.line)} className="flex w-full items-center gap-2 px-3 py-1 text-left text-xs hover:bg-surface-2">
                          <CircleExclamationPoint className="size-3.5 shrink-0 text-danger" />
                          <span className="truncate">{pr.message}</span>
                          <span className="ml-auto shrink-0 font-mono text-[10.5px] text-subtle">
                            {fileName(p)}:{pr.line}
                          </span>
                        </button>
                      )),
                    )
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex h-6 shrink-0 items-center gap-3 border-t border-line bg-surface px-2.5 font-mono text-[10.5px] text-subtle">
            <button onClick={() => setShowProblems((v) => !v)} className={cn('flex items-center gap-1 hover:text-fg', totalProblems && 'text-danger')} aria-expanded={showProblems}>
              {totalProblems ? <CircleExclamationPoint className="size-3" /> : <CircleCheck className="size-3 text-success" />}
              {totalProblems ? `${totalProblems} ${totalProblems === 1 ? 'problem' : 'problems'}` : 'No problems'}
            </button>
            {ws.modified.has(path) && <span className="text-warning">● Modified</span>}
            <span className="ml-auto">
              Ln {cursor.line}, Col {cursor.col}
            </span>
            <span className="hidden sm:inline">Spaces: 2</span>
            <span className="hidden sm:inline">UTF-8</span>
            <span>{LANG_LABEL[lang] ?? lang}</span>
          </div>
        </>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl border border-line bg-surface text-subtle">
            <FileCode className="size-5" />
          </span>
          <p className="text-sm font-medium">No file open</p>
          <p className="max-w-xs text-xs text-muted">Pick a file from the explorer, or click an element in the preview with inspect mode on.</p>
          <p className="flex items-center gap-1 text-[11px] text-subtle">
            <Kbd>{modKey}</Kbd>
            <Kbd>K</Kbd> to search everything
          </p>
          {ws.paths[0] && (
            <Button size="sm" variant="secondary" onClick={() => ws.openFile(ws.generated.entry in ws.files ? ws.generated.entry : ws.paths[0])}>
              Open {fileName(ws.generated.entry)}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function ExplainDrawer({ path, content, onClose }: { path: string; content: string; onClose: () => void }) {
  const ws = useWorkspace()
  const explanation: Explanation = useMemo(() => explainFile(path, content, ws.project.options), [path, content, ws.project.options])
  const [summary, setSummary] = useState('')
  const [shown, setShown] = useState(0)

  useEffect(() => {
    const ac = new AbortController()
    setSummary('')
    setShown(0)
    ;(async () => {
      try {
        await streamText(explanation.summary, setSummary, ac.signal)
        for (let i = 1; i <= explanation.points.length + explanation.suggestions.length; i++) {
          await new Promise((r) => setTimeout(r, 140))
          if (ac.signal.aborted) return
          setShown(i)
        }
      } catch {}
    })()
    return () => ac.abort()
    // Re-run only when switching files, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path])

  return (
    <motion.aside
      initial={{ x: 24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 24, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 34 }}
      aria-label="Code explanation"
      className="absolute inset-y-0 right-0 z-20 flex w-[min(20rem,85%)] flex-col border-l border-line bg-surface/95 shadow-2xl backdrop-blur-xl"
    >
      <div className="flex h-10 items-center gap-2 border-b border-line px-3">
        <Lightbulb className="size-3.5 text-accent" />
        <span className="text-xs font-semibold">Explain {explanation.title}</span>
        <button onClick={onClose} aria-label="Close explanation" className="ml-auto text-subtle hover:text-fg">
          <X className="size-3.5" />
        </button>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto p-3 text-[13px] leading-6 scrollbar-thin">
        <p className="text-fg">
          {summary}
          {summary.length < explanation.summary.length && <span className="ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 animate-caret bg-accent" />}
        </p>
        <ul className="space-y-2">
          {explanation.points.slice(0, shown).map((pt, i) => (
            <motion.li key={i} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2 text-muted">
              {pt.line ? (
                <button onClick={() => ws.openFile(path, pt.line)} className="h-5 shrink-0 rounded bg-accent/12 px-1.5 font-mono text-[10.5px] text-accent hover:bg-accent/20">
                  L{pt.line}
                </button>
              ) : (
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-line-strong" />
              )}
              <span>{pt.text}</span>
            </motion.li>
          ))}
        </ul>
        {shown > explanation.points.length && (
          <div className="rounded-lg border border-line bg-surface-2/50 p-2.5">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-subtle uppercase">
              <Lightbulb className="size-3.5 text-warning" /> Suggestions
            </p>
            <ul className="mt-1.5 space-y-1 text-xs text-muted">
              {explanation.suggestions.slice(0, shown - explanation.points.length).map((s) => (
                <li key={s}>• {s}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </motion.aside>
  )
}
