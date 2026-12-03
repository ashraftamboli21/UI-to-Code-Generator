import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  Check,
  CircleExclamationPoint,
  Code,
  Component,
  ImageUp,
  Link2,
  MessageSquareText,
  MonitorSmartphone,
  PenTool,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { FigmaIcon } from '@/components/ui/brand-icons'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { Badge, Kbd, Skeleton, Spinner } from '@/components/ui/misc'
import { Segmented, TabsBar, TabsContent, TabsRoot } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { Tip } from '@/components/ui/tooltip'
import { fetchFigmaFrames, figmaUrlValid, GENERATION_STAGES, runGeneration, type FigmaFrame, type GenerationInput } from '@/lib/ai'
import { SAMPLES } from '@/lib/samples'
import { ACCENTS, DEFAULT_OPTIONS, FRAMEWORKS, STYLINGS, frameworkLabel, normalizeOptions, optionConstraint, stylingLabel, type GenOptions } from '@/lib/site/types'
import { PRESETS } from '@/lib/site/presets'
import { addHistory, createProject, type InputKind } from '@/lib/store'
import { cn, formatBytes, modKey } from '@/lib/utils'
import { SketchPad } from './SketchPad'
import { DetectionEditor, DetectionOverlay } from './DetectionEditor'
import { useDetections, type Detection } from '@/lib/detect'

type Tab = Exclude<InputKind, 'template'>
type UploadedFile = { name: string; size: number; type: string; dataUrl: string; width?: number; height?: number }

const ACCEPT = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']
const MAX_BYTES = 10 * 1024 * 1024
const EXAMPLE_PROMPTS = [
  'A pricing page for an AI writing tool called Quill, with three plans',
  'Admin dashboard with revenue stats and a recent invoices table',
  'Landing page for a specialty coffee subscription, warm amber palette',
  'Minimal sign-in screen with email and password',
]

function readImage(file: File): Promise<UploadedFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read that file.'))
    reader.onload = () => {
      const dataUrl = String(reader.result)
      const img = new Image()
      img.onload = () => resolve({ name: file.name, size: file.size, type: file.type, dataUrl, width: img.naturalWidth, height: img.naturalHeight })
      img.onerror = () => resolve({ name: file.name, size: file.size, type: file.type, dataUrl })
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  })
}

function validateFile(file: File) {
  if (!ACCEPT.includes(file.type)) return `“${file.name}” isn’t supported. Use PNG, JPG, SVG, or WebP.`
  if (file.size > MAX_BYTES) return `That file is ${formatBytes(file.size)} — the limit is 10 MB.`
  return null
}

export function UploadStudio({ compact, onDone }: { compact?: boolean; onDone?: (projectId: string) => void }) {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('screenshot')
  const [file, setFile] = useState<UploadedFile | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [figmaUrl, setFigmaUrl] = useState('')
  const [figma, setFigma] = useState<{ status: 'idle' | 'loading' | 'error' | 'ready'; frames: FigmaFrame[]; error?: string; selected?: string }>({ status: 'idle', frames: [] })
  const [sketch, setSketch] = useState<{ dataUrl: string; shapes: number; photo?: boolean } | null>(null)
  const [prompt, setPrompt] = useState('')
  const [options, setOptions] = useState<GenOptions>(DEFAULT_OPTIONS)
  const [gen, setGen] = useState<{ status: 'idle' | 'running' | 'error'; stage: number; pct: number; error?: string }>({ status: 'idle', stage: 0, pct: 0 })
  const abortRef = useRef<AbortController | null>(null)
  const figmaAbort = useRef<AbortController | null>(null)
  const det = useDetections(file)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [askLangOpen, setAskLangOpen] = useState(false)

  useEffect(() => () => abortRef.current?.abort(), [])

  const acceptFile = useCallback(async (f: File, via: 'drop' | 'browse' | 'paste') => {
    const err = validateFile(f)
    setFileError(err)
    if (err) return
    const uploaded = await readImage(f)
    setFile(uploaded)
    setTab('screenshot')
    if (via === 'paste') toast.success('Image pasted from clipboard', { description: uploaded.name })
  }, [])

  // Clipboard image paste anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (!compact && document.querySelector('[data-studio-dialog]')) return
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.kind === 'file' && i.type.startsWith('image/'))
      const f = item?.getAsFile()
      if (!f) return
      e.preventDefault()
      const named = f.name && f.name !== 'image.png' ? f : new File([f], `pasted-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.png`, { type: f.type })
      void acceptFile(named, 'paste')
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [acceptFile, compact])

  const loadSample = async (s: (typeof SAMPLES)[number]) => {
    const blob = await (await fetch(s.url)).blob()
    setFileError(null)
    setFile({ name: s.name, size: blob.size, type: 'image/svg+xml', dataUrl: s.url, width: 1440, height: 900 })
  }

  const fetchFrames = async (url = figmaUrl) => {
    figmaAbort.current?.abort()
    if (!figmaUrlValid(url)) {
      setFigma({ status: 'error', frames: [], error: 'Paste a figma.com/file or figma.com/design link.' })
      return
    }
    const ac = new AbortController()
    figmaAbort.current = ac
    setFigma({ status: 'loading', frames: [] })
    try {
      const frames = await fetchFigmaFrames(url, ac.signal)
      setFigma({ status: 'ready', frames, selected: frames[0].id })
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setFigma({ status: 'error', frames: [], error: (e as Error).message })
    }
  }

  const selectedFrame = figma.frames.find((f) => f.id === figma.selected)
  const ready =
    (tab === 'screenshot' && !!file && det.status === 'ready') ||
    (tab === 'figma' && figma.status === 'ready' && !!selectedFrame) ||
    (tab === 'sketch' && !!sketch) ||
    (tab === 'prompt' && prompt.trim().length >= 12)
  const notReadyReason = {
    screenshot: !file ? 'Add a screenshot first' : det.status === 'error' ? 'Retry screenshot detection' : 'Wait for screenshot detection to finish',
    figma: 'Fetch a Figma file and pick a frame',
    sketch: 'Draw or upload a sketch first',
    prompt: 'Describe your UI in at least a few words',
  }[tab]

  const generate = async (chosenOptions: GenOptions = options) => {
    if (!ready || gen.status === 'running') return
    const opts = normalizeOptions(chosenOptions)
    const input: GenerationInput =
      tab === 'screenshot'
        ? { kind: 'screenshot', name: file!.name, dataUrl: file!.dataUrl, width: file!.width, height: file!.height, detections: det.items }
        : tab === 'figma'
          ? { kind: 'figma', url: figmaUrl, frame: selectedFrame! }
          : tab === 'sketch'
            ? { kind: 'sketch', dataUrl: sketch!.dataUrl, shapes: sketch!.shapes }
            : { kind: 'prompt', text: prompt.trim() }
    const ac = new AbortController()
    abortRef.current = ac
    setGen({ status: 'running', stage: 0, pct: 0 })
    try {
      const res = await runGeneration(input, opts, { signal: ac.signal, onProgress: (stage, pct) => setGen((g) => ({ ...g, stage, pct })) })
      const id = createProject({
        name: res.name.charAt(0).toUpperCase() + res.name.slice(1),
        source: tab,
        config: res.config,
        options: opts,
        upload: tab === 'screenshot' ? file!.dataUrl : tab === 'sketch' ? sketch!.dataUrl : undefined,
        label: res.label,
        durationMs: res.durationMs,
        prompt: tab === 'prompt' ? prompt.trim() : undefined,
        files: res.backend?.files,
        previewHtml: res.backend?.html,
      })
      setGen({ status: 'idle', stage: 0, pct: 0 })
      toast.success('Code generated', {
        description: `${res.name} · ${frameworkLabel(opts.framework)} (${opts.language === 'ts' ? 'TypeScript' : 'JavaScript'}) + ${stylingLabel(opts.styling)} in ${(res.durationMs / 1000).toFixed(1)}s`,
      })
      if (onDone) onDone(id)
      else navigate('/playground')
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        setGen({ status: 'idle', stage: 0, pct: 0 })
        toast('Generation cancelled')
        return
      }
      setGen({ status: 'error', stage: 0, pct: 0, error: (e as Error).message || 'Something went wrong. Please try again.' })
      addHistory({ projectId: '', projectName: 'Untitled', kind: 'generate', label: 'Generation failed', framework: opts.framework, durationMs: 0, status: 'failed' })
    }
  }

  const requestGenerate = () => {
    if (!ready || gen.status === 'running') return
    setAskLangOpen(true)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      requestGenerate()
    }
  }

  const setOpt = <K extends keyof GenOptions>(key: K, value: GenOptions[K]) => setOptions((o) => normalizeOptions({ ...o, [key]: value }))
  const running = gen.status === 'running'

  return (
    <div
      onKeyDown={onKeyDown}
      data-studio-dialog={compact ? '' : undefined}
      className={cn('relative overflow-hidden', !compact && 'rounded-[22px] border border-line bg-surface/85 shadow-[0_30px_80px_-40px_rgb(0_0_0/0.6)] backdrop-blur-xl')}
    >
      <TabsRoot value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <div className={cn('flex flex-wrap items-center justify-between gap-3 border-b border-line', compact ? 'px-5 py-3' : 'px-4 py-3 sm:px-5')}>
          <TabsBar
            label="Input type"
            value={tab}
            layoutId={compact ? 'studio-tab-compact' : 'studio-tab'}
            items={[
              { value: 'screenshot', label: 'Upload Screenshot', icon: <ImageUp /> },
            ]}
          />
          <p className="hidden items-center gap-1.5 text-xs text-subtle md:flex">
            <Kbd>{modKey}</Kbd>
            <Kbd>V</Kbd> paste anywhere
          </p>
        </div>

        <div className={cn('grid lg:grid-cols-[minmax(0,1fr)_320px]', compact && 'lg:grid-cols-[minmax(0,1fr)_300px]')}>
          <div className="relative min-h-[360px] p-4 sm:p-5">
            <TabsContent value="screenshot" className="outline-none">
              {file ? (
                <>
                  <FilePreview file={file} onRemove={() => setFile(null)} onReplace={(f) => acceptFile(f, 'browse')} scanning={running || det.status === 'running'} detections={det.items} detecting={det.status === 'running'} onReview={() => setReviewOpen(true)} />
                  {det.status === 'error' && (
                    <p role="alert" className="mt-3 flex items-center justify-between gap-3 text-xs text-danger">
                      <span>{det.error}</span>
                      <button type="button" className="shrink-0 underline underline-offset-2" onClick={() => det.rerun()}>
                        Retry
                      </button>
                    </p>
                  )}
                  <DetectionEditor open={reviewOpen} onOpenChange={setReviewOpen} image={file.dataUrl} yolo={det.yolo} items={det.items} onApply={det.setItems} onRerun={det.rerun} />
                </>
              ) : (
                <Dropzone onFile={(f) => acceptFile(f, 'drop')} error={fileError}>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs text-subtle">
                    <span>No screenshot handy?</span>
                    {SAMPLES.map((s) => (
                      <button key={s.id} type="button" onClick={() => loadSample(s)} className="rounded-full border border-line bg-surface px-2.5 py-1 text-muted transition-colors hover:border-accent/50 hover:text-fg">
                        {s.label}
                      </button>
                    ))}
                  </div>
                </Dropzone>
              )}
            </TabsContent>

            <AnimatePresence>{running && <ProgressOverlay stage={gen.stage} pct={gen.pct} onCancel={() => abortRef.current?.abort()} />}</AnimatePresence>
          </div>

          <aside className="border-t border-line p-4 sm:p-5 lg:border-t-0 lg:border-l" aria-label="Output settings">
            <h3 className="font-mono text-[11px] tracking-wider text-subtle uppercase">Output language</h3>
            <ChoiceGrid
              label="Framework"
              value={options.framework}
              onChange={(v) => setOpt('framework', v)}
              cols={3}
              items={FRAMEWORKS.map((f) => ({ value: f.value, label: f.label }))}
            />
            <ChoiceGrid
              label="Styling"
              value={options.styling}
              onChange={(v) => setOpt('styling', v)}
              cols={2}
              items={STYLINGS.map((s) => ({ value: s.value, label: s.label, disabled: s.value === 'styled' ? optionConstraint(options, 'styled') : null }))}
            />
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-muted">Language</p>
              <Segmented
                label="Language"
                layoutId={compact ? 'lang-compact' : 'lang'}
                stretch
                size="sm"
                value={options.language}
                onChange={(v) => setOpt('language', v)}
                items={[
                  { value: 'ts', label: 'TypeScript', disabled: options.framework === 'html' ? optionConstraint(options, 'js') : null },
                  { value: 'js', label: 'JavaScript', disabled: optionConstraint(options, 'js') },
                ]}
              />
            </div>
            <div className="mt-5 space-y-3.5 border-t border-line pt-4">
              <Switch checked={options.responsive} onCheckedChange={(v) => setOpt('responsive', v)} icon={<MonitorSmartphone />} label="Responsive design" description="Mobile, tablet, and desktop breakpoints" />
              <Switch checked={options.components} onCheckedChange={(v) => setOpt('components', v)} icon={<Component />} label="Component-based output" description="One file per section" />
            </div>
          </aside>
        </div>
      </TabsRoot>

      <div className="flex flex-col gap-3 border-t border-line bg-surface-2/30 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
        <div className="min-w-0 flex-1 text-xs text-muted">
          <AnimatePresence mode="wait" initial={false}>
            {gen.status === 'error' ? (
              <motion.p key="err" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="alert" className="flex items-center gap-2 text-danger">
                <CircleExclamationPoint className="size-4 shrink-0" />
                <span className="truncate">{gen.error}</span>
                <button className="shrink-0 font-medium underline underline-offset-2" onClick={() => setGen({ status: 'idle', stage: 0, pct: 0 })}>
                  Dismiss
                </button>
              </motion.p>
            ) : (
              <motion.p key="info" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-medium text-fg">
                  {frameworkLabel(options.framework)} · {stylingLabel(options.styling)} · {options.framework === 'html' ? 'HTML/CSS' : options.language === 'ts' ? 'TypeScript' : 'JavaScript'}
                </span>
              </motion.p>
            )}
          </AnimatePresence>
        </div>
        <Tip content={notReadyReason} disabled={ready || running}>
          <span className="inline-flex">
            <GenerateButton onClick={requestGenerate} disabled={!ready} running={running} pct={gen.pct} />
          </span>
        </Tip>
      </div>

      <Modal
        open={askLangOpen}
        onOpenChange={setAskLangOpen}
        title="Choose output language"
        description="Select which framework, styling, and language you want your generated code in."
        icon={<Code className="size-4" />}
        className="max-w-lg"
      >
        <div className="px-5 py-4">
          <p className="mb-2 text-xs font-medium text-muted">Quick presets</p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {(
              [
                { label: 'React · TypeScript', fw: 'react', lang: 'ts', st: 'css' },
                { label: 'React · JavaScript', fw: 'react', lang: 'js', st: 'css' },
                { label: 'Next.js · TS', fw: 'next', lang: 'ts', st: 'css' },
                { label: 'Vue 3 · TS', fw: 'vue', lang: 'ts', st: 'css' },
                { label: 'Angular · TS', fw: 'angular', lang: 'ts', st: 'css' },
                { label: 'HTML + CSS', fw: 'html', lang: 'js', st: 'css' },
              ] as const
            ).map((preset) => {
              const active = options.framework === preset.fw && options.language === preset.lang
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setOptions((o) => normalizeOptions({ ...o, framework: preset.fw, language: preset.lang, styling: preset.st }))}
                  className={cn(
                    'h-9 rounded-lg border px-2.5 text-xs font-medium transition-all',
                    active ? 'border-accent/70 bg-accent/10 text-fg' : 'border-line bg-surface text-muted hover:border-line-strong hover:text-fg',
                  )}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          <ChoiceGrid
            label="Framework"
            value={options.framework}
            onChange={(v) => setOpt('framework', v)}
            cols={3}
            items={FRAMEWORKS.map((f) => ({ value: f.value, label: f.label }))}
          />
          <ChoiceGrid
            label="Styling"
            value={options.styling}
            onChange={(v) => setOpt('styling', v)}
            cols={2}
            items={STYLINGS.map((s) => ({ value: s.value, label: s.label, disabled: s.value === 'styled' ? optionConstraint(options, 'styled') : null }))}
          />
          <div className="mt-4">
            <p className="mb-2 text-xs font-medium text-muted">Language</p>
            <Segmented
              label="Output language"
              layoutId="ask-lang-modal"
              stretch
              size="sm"
              value={options.language}
              onChange={(v) => setOpt('language', v)}
              items={[
                { value: 'ts', label: 'TypeScript', disabled: options.framework === 'html' ? optionConstraint(options, 'js') : null },
                { value: 'js', label: 'JavaScript', disabled: optionConstraint(options, 'js') },
              ]}
            />
          </div>

          <div className="mt-6 flex items-center justify-end gap-2 border-t border-line pt-4">
            <Button variant="ghost" onClick={() => setAskLangOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                setAskLangOpen(false)
                void generate(options)
              }}
            >
              Generate {frameworkLabel(options.framework)} {options.framework === 'html' ? 'Code' : options.language === 'ts' ? '(TS)' : '(JS)'}
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function ChoiceGrid<T extends string>({
  label,
  value,
  onChange,
  items,
  cols,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  items: { value: T; label: string; disabled?: string | null }[]
  cols: 2 | 3
}) {
  return (
    <fieldset className="mt-4">
      <legend className="mb-2 text-xs font-medium text-muted">{label}</legend>
      <div role="radiogroup" aria-label={label} className={cn('grid gap-1.5', cols === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        {items.map((it) => {
          const active = it.value === value
          const btn = (
            <button
              key={it.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={!!it.disabled}
              onClick={() => onChange(it.value)}
              className={cn(
                'relative h-8 w-full truncate rounded-lg border px-2 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-40',
                active ? 'border-accent/70 bg-accent/10 text-fg shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_14%,transparent)]' : 'border-line bg-surface text-muted hover:border-line-strong hover:text-fg',
              )}
            >
              {it.label}
            </button>
          )
          return it.disabled ? (
            <Tip key={it.value} content={it.disabled}>
              <span tabIndex={0} className="block">
                {btn}
              </span>
            </Tip>
          ) : (
            btn
          )
        })}
      </div>
    </fieldset>
  )
}

export function GenerateButton({ onClick, disabled, running, pct }: { onClick: () => void; disabled?: boolean; running?: boolean; pct?: number }) {
  return (
    <span className="group/gen relative inline-flex w-full sm:w-auto">
      <span aria-hidden className={cn('absolute -inset-1 rounded-2xl bg-[linear-gradient(90deg,#8b5cf6,#6366f1,#c084fc)] opacity-40 blur-lg transition-opacity duration-500 group-hover/gen:opacity-75', (disabled && !running) && 'opacity-0 group-hover/gen:opacity-0', running && 'animate-pulse opacity-80')} />
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || running}
        aria-busy={running}
        className="relative inline-flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[linear-gradient(180deg,#9b74ff,#7c4dff)] px-6 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_1px_2px_rgb(0_0_0/0.3)] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:saturate-50 sm:w-auto"
      >
        {running && <span aria-hidden className="absolute inset-y-0 left-0 bg-white/15 transition-[width] duration-200" style={{ width: `${pct ?? 0}%` }} />}
        <span aria-hidden className="absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/30 to-transparent opacity-0 transition-all duration-700 group-hover/gen:left-full group-hover/gen:opacity-100" />
        <span className="relative flex items-center gap-2">
          {running && <Spinner />}
          {running ? `Generating… ${pct ?? 0}%` : 'Generate Code'}
          {!running && <span className="ml-1 hidden items-center gap-0.5 rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-[10px] sm:inline-flex">{modKey}↵</span>}
        </span>
      </button>
    </span>
  )
}

function Dropzone({ onFile, error, children }: { onFile: (f: File) => void; error: string | null; children?: ReactNode }) {
  const [drag, setDrag] = useState(false)
  const counter = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const stop = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }
  return (
    <div
      onDragEnter={(e) => {
        stop(e)
        counter.current++
        setDrag(true)
      }}
      onDragOver={(e) => {
        stop(e)
        e.dataTransfer.dropEffect = 'copy'
      }}
      onDragLeave={(e) => {
        stop(e)
        if (--counter.current <= 0) {
          counter.current = 0
          setDrag(false)
        }
      }}
      onDrop={(e) => {
        stop(e)
        counter.current = 0
        setDrag(false)
        const f = e.dataTransfer.files?.[0]
        if (f) onFile(f)
      }}
      className={cn('relative flex min-h-[320px] flex-col items-center justify-center rounded-2xl px-6 py-10 text-center transition-colors duration-200', drag ? 'bg-accent/[0.07]' : 'bg-surface-2/30')}
    >
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
        <rect
          x="0.75"
          y="0.75"
          rx="16"
          className="dash-rect fill-none transition-[stroke] duration-200"
          data-active={drag}
          style={{ width: 'calc(100% - 1.5px)', height: 'calc(100% - 1.5px)', stroke: drag ? 'var(--accent)' : 'var(--line-strong)', strokeWidth: drag ? 2 : 1.5 }}
        />
      </svg>
      <motion.div
        animate={drag ? { y: -6, scale: 1.06 } : { y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 18 }}
        className={cn('flex size-14 items-center justify-center rounded-2xl border transition-colors', drag ? 'border-accent/50 bg-accent/15 text-accent' : 'border-line bg-surface text-muted')}
      >
        <Upload className="size-6" />
      </motion.div>
      <p className="mt-5 text-base font-medium">{drag ? 'Drop to upload' : 'Drag & drop a UI screenshot'}</p>
      <p className="mt-1 text-sm text-muted">
        or{' '}
        <button type="button" onClick={() => inputRef.current?.click()} className="font-medium text-accent underline-offset-4 hover:underline">
          browse files
        </button>{' '}
        · paste with <Kbd>{modKey}</Kbd> <Kbd>V</Kbd>
      </p>
      <div className="mt-4 flex gap-1.5">
        {['PNG', 'JPG', 'SVG', 'WEBP'].map((f) => (
          <Badge key={f} className="font-mono">
            {f}
          </Badge>
        ))}
        <Badge>up to 10 MB</Badge>
      </div>
      {error && (
        <p role="alert" className="mt-4 flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          <CircleExclamationPoint className="size-4" /> {error}
        </p>
      )}
      {children}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT.join(',')}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}

function FilePreview({ file, onRemove, onReplace, scanning, detections = [], detecting, onReview }: { file: UploadedFile; onRemove: () => void; onReplace: (f: File) => void; scanning?: boolean; detections?: Detection[]; detecting?: boolean; onReview?: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const manual = detections.filter((d) => d.source === 'manual').length
  return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="relative flex max-h-[300px] min-h-[220px] items-center justify-center overflow-hidden bg-[conic-gradient(var(--surface-2)_25%,transparent_0_50%,var(--surface-2)_0_75%,transparent_0)] bg-[length:16px_16px] p-4">
        <div className="relative">
          <img src={file.dataUrl} alt={`Preview of ${file.name}`} className="block max-h-[268px] max-w-full rounded-lg object-contain shadow-lg" />
          <div className="pointer-events-none absolute inset-0 [&_span]:hidden">
            <DetectionOverlay items={detections} />
          </div>
        </div>
        {onReview && (
          <div className="absolute bottom-3 left-3">
            <Button size="xs" variant="secondary" onClick={onReview} disabled={detecting}>
              {detecting ? <Spinner className="size-3" /> : <PenTool className="size-3" />}
              {detecting ? 'Detecting elements…' : `Review & mark · ${detections.length} found${manual ? ` (${manual} by you)` : ''}`}
            </Button>
          </div>
        )}
        {scanning && <div aria-hidden className="absolute inset-x-0 h-16 animate-scan bg-linear-to-b from-transparent via-accent/25 to-transparent" />}
        <div className="absolute top-3 right-3 flex gap-1.5">
          <Button size="xs" variant="secondary" onClick={() => inputRef.current?.click()}>
            <RefreshCw className="size-3" /> Replace
          </Button>
          <Button size="icon-xs" variant="secondary" aria-label="Remove image" onClick={onRemove}>
            <X className="size-3.5" />
          </Button>
        </div>
      </div>
      <div className="flex items-center gap-3 border-t border-line px-4 py-3 text-sm">
        <ImageUp className="size-4 text-accent" />
        <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
        <span className="hidden text-xs text-subtle sm:inline">
          {formatBytes(file.size)}
          {file.width ? ` · ${file.width}×${file.height}` : ''}
        </span>
        <Badge tone="success">
          <Check className="size-3" /> Ready
        </Badge>
      </div>
      <input ref={inputRef} type="file" accept={ACCEPT.join(',')} className="sr-only" tabIndex={-1} onChange={(e) => e.target.files?.[0] && onReplace(e.target.files[0])} />
    </motion.div>
  )
}

function FigmaImport({
  url,
  setUrl,
  state,
  onFetch,
  onSelect,
}: {
  url: string
  setUrl: (u: string) => void
  state: { status: 'idle' | 'loading' | 'error' | 'ready'; frames: FigmaFrame[]; error?: string; selected?: string }
  onFetch: (url?: string) => void
  onSelect: (id: string) => void
}) {
  const example = 'https://www.figma.com/design/Xk9QnUe2Lr7/Aurora-Marketing?node-id=1-2'
  return (
    <div>
      <label htmlFor="figma-url" className="text-sm font-medium">
        Figma file or frame link
      </label>
      <form
        className="mt-2 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault()
          onFetch()
        }}
      >
        <div className={cn('flex h-10 flex-1 items-center gap-2.5 rounded-xl border bg-surface-2/40 px-3 transition-colors focus-within:border-accent/60 focus-within:bg-surface', state.status === 'error' ? 'border-danger/50' : 'border-line')}>
          <FigmaIcon className="h-4 w-3 shrink-0" />
          <input
            id="figma-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://www.figma.com/design/…"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle"
            aria-invalid={state.status === 'error'}
            aria-describedby="figma-help"
          />
        </div>
        <Button type="submit" variant="secondary" className="h-10" disabled={!url.trim() || state.status === 'loading'}>
          {state.status === 'loading' ? <Spinner /> : <Link2 className="size-4" />}
          Fetch frames
        </Button>
      </form>
      <p id="figma-help" className="mt-2 text-xs text-subtle">
        File must be shared as “Anyone with the link can view”.{' '}
        <button
          type="button"
          className="font-medium text-accent hover:underline"
          onClick={() => {
            setUrl(example)
            onFetch(example)
          }}
        >
          Use an example file
        </button>
      </p>
      {state.status === 'error' && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-danger">
          <CircleExclamationPoint className="mt-px size-4 shrink-0" /> {state.error}
        </p>
      )}
      <div className="mt-5">
        {state.status === 'loading' && (
          <div className="grid grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-line p-2">
                <Skeleton className="aspect-[16/9] w-full rounded-lg" />
                <Skeleton className="mt-2.5 h-3 w-2/3" />
                <Skeleton className="mt-1.5 h-2.5 w-1/3" />
              </div>
            ))}
          </div>
        )}
        {state.status === 'ready' && (
          <div role="radiogroup" aria-label="Frames" className="grid grid-cols-2 gap-3">
            {state.frames.map((f, i) => {
              const active = f.id === state.selected
              const p = PRESETS[f.preset]
              return (
                <motion.button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelect(f.id)}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className={cn('rounded-xl border p-2 text-left transition-all', active ? 'border-accent/70 bg-accent/[0.06] shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_14%,transparent)]' : 'border-line hover:border-line-strong')}
                >
                  <FrameThumb layout={p.layout} accent={ACCENTS[p.accent].hex} />
                  <span className="mt-2 flex items-center justify-between gap-2 px-0.5">
                    <span className="truncate text-xs font-medium">{f.name}</span>
                    {active && <Check className="size-3.5 shrink-0 text-accent" />}
                  </span>
                  <span className="px-0.5 font-mono text-[10.5px] text-subtle">{f.size}</span>
                </motion.button>
              )
            })}
          </div>
        )}
        {state.status === 'idle' && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line px-6 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl border border-line bg-surface">
              <FigmaIcon className="h-6 w-4" />
            </div>
            <p className="mt-4 text-sm font-medium">Import frames with layers and tokens intact</p>
            <p className="mt-1 max-w-sm text-xs text-muted">Auto-layout becomes flexbox, variables become theme tokens, and components map to reusable code.</p>
          </div>
        )}
      </div>
    </div>
  )
}

function FrameThumb({ layout, accent }: { layout: string; accent: string }) {
  return (
    <span className="relative block aspect-[16/9] overflow-hidden rounded-lg border border-line bg-white">
      {layout === 'dashboard' ? (
        <span className="absolute inset-0 flex">
          <span className="w-1/5 border-r border-zinc-200 p-1.5">
            <span className="block h-1.5 w-3/4 rounded-sm" style={{ background: accent }} />
            {[0, 1, 2].map((i) => (
              <span key={i} className="mt-1.5 block h-1 w-full rounded-sm bg-zinc-200" />
            ))}
          </span>
          <span className="grid flex-1 grid-cols-3 content-start gap-1 p-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-4 rounded-sm border border-zinc-200" />
            ))}
            <span className="col-span-3 h-8 rounded-sm border border-zinc-200" />
          </span>
        </span>
      ) : layout === 'auth' ? (
        <span className="absolute inset-0 flex items-center justify-center bg-zinc-50">
          <span className="w-2/5 rounded-md border border-zinc-200 bg-white p-1.5">
            <span className="block h-1.5 w-1/2 rounded-sm bg-zinc-800" />
            <span className="mt-1.5 block h-2 rounded-sm border border-zinc-200" />
            <span className="mt-1 block h-2 rounded-sm border border-zinc-200" />
            <span className="mt-1.5 block h-2 rounded-sm" style={{ background: accent }} />
          </span>
        </span>
      ) : (
        <span className="absolute inset-0 flex flex-col items-center p-2">
          <span className="flex w-full justify-between">
            <span className="h-1.5 w-6 rounded-sm" style={{ background: accent }} />
            <span className="h-1.5 w-10 rounded-sm bg-zinc-200" />
          </span>
          <span className="mt-3 h-2 w-3/5 rounded-sm bg-zinc-800" />
          <span className="mt-1 h-1.5 w-2/5 rounded-sm bg-zinc-300" />
          <span className="mt-2 h-2.5 w-10 rounded-sm" style={{ background: accent }} />
          <span className="mt-auto grid w-full grid-cols-3 gap-1">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-4 rounded-sm border border-zinc-200" />
            ))}
          </span>
        </span>
      )}
    </span>
  )
}

function ProgressOverlay({ stage, pct, onCancel }: { stage: number; pct: number; onCancel: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-10 flex items-center justify-center bg-surface/85 p-6 backdrop-blur-md"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3">
          <span className="relative flex size-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Spinner className="size-5" />
            <span className="absolute inset-0 animate-ping rounded-xl bg-accent/20" />
          </span>
          <div className="flex-1">
            <p className="text-sm font-semibold">{GENERATION_STAGES[stage]?.label ?? 'Finishing up'}…</p>
            <p className="text-xs text-muted">Usually takes about 5 seconds</p>
          </div>
          <span className="font-mono text-lg font-semibold tabular-nums">{pct}%</span>
        </div>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-2">
          <motion.div className="h-full rounded-full bg-[linear-gradient(90deg,#8b5cf6,#6366f1)]" animate={{ width: `${pct}%` }} transition={{ ease: 'easeOut', duration: 0.2 }} />
        </div>
        <ol className="mt-5 space-y-2.5">
          {GENERATION_STAGES.map((s, i) => (
            <li key={s.id} className={cn('flex items-center gap-2.5 text-sm transition-colors', i < stage ? 'text-muted' : i === stage ? 'text-fg' : 'text-subtle/70')}>
              <span className={cn('flex size-5 items-center justify-center rounded-full border', i < stage ? 'border-success/40 bg-success/15 text-success' : i === stage ? 'border-accent/50 text-accent' : 'border-line')}>
                {i < stage ? <Check className="size-3" /> : i === stage ? <Spinner className="size-3" /> : null}
              </span>
              {s.label}
            </li>
          ))}
        </ol>
        <Button variant="ghost" size="sm" className="mt-5 w-full" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </motion.div>
  )
}
