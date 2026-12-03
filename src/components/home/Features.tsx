import { AnimatePresence, LayoutGroup, motion, useInView } from 'motion/react'
import {
  Box,
  Check,
  ChevronRight,
  Download,
  FileCode,
  Folder,
  Image as ImageIcon,
  Laptop,
  Layers,
  MonitorSmartphone,
  RotateCcw,
  ScanLine,
  Smartphone,
  Tablet,
  Zap,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CodeBlock } from '@/components/editor/CodeBlock'
import { FigmaIcon, GitHubIcon } from '@/components/ui/brand-icons'
import { SpotlightCard } from '@/components/ui/effects'
import { SectionHeading } from '@/components/ui/misc'
import { Segmented } from '@/components/ui/segmented'
import { cn, sleep } from '@/lib/utils'

function Card({ title, description, icon, className, children }: { title: string; description: string; icon: ReactNode; className?: string; children: ReactNode }) {
  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } } }}
      className={cn('min-w-0', className)}
    >
      <SpotlightCard className="h-full" innerClassName="flex h-full flex-col">
        <div className="relative min-h-[200px] flex-1 overflow-hidden border-b border-line/70 bg-[linear-gradient(180deg,var(--surface-2),transparent)]">{children}</div>
        <div className="relative flex gap-3 p-5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-accent [&_svg]:size-4">{icon}</span>
          <div>
            <h3 className="text-[15px] font-semibold tracking-tight">{title}</h3>
            <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
          </div>
        </div>
      </SpotlightCard>
    </motion.div>
  )
}

export function Features() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-120px' })
  return (
    <section id="features" className="relative scroll-mt-20 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading
          index="03"
          eyebrow="Features"
          title={
            <>
              Everything between the mockup
              <br className="hidden sm:block" /> and the merge request.
            </>
          }
          description="Every capability below is live — hover, click, and drag to try them."
        />
        <motion.div
          ref={ref}
          initial="hidden"
          animate={inView ? 'show' : 'hidden'}
          transition={{ staggerChildren: 0.07 }}
          className="mt-14 grid gap-4 md:grid-cols-6 lg:grid-cols-12"
        >
          <Card className="md:col-span-6 lg:col-span-7" title="Screenshot to Code" description="Drop any screenshot. Layout, hierarchy, and components are detected automatically." icon={<ImageIcon />}>
            <ScreenshotDemo />
          </Card>
          <Card className="md:col-span-6 lg:col-span-5" title="Figma to Code" description="Layers become components. Hover a layer to see the code it maps to." icon={<FigmaIcon className="h-4 w-3" />}>
            <FigmaDemo />
          </Card>
          <Card className="md:col-span-3 lg:col-span-4" title="Real-Time Preview" description="Tweak a value and watch code and preview update in the same frame." icon={<Zap />}>
            <RealtimeDemo />
          </Card>
          <Card className="md:col-span-3 lg:col-span-4" title="AI Code Editing" description="Describe a change in plain English. Review the diff before it lands." icon={<FileCode />}>
            <AiEditDemo />
          </Card>
          <Card className="md:col-span-6 lg:col-span-4" title="Responsive Generation" description="Breakpoints are generated, not guessed. Switch devices to see the grid reflow." icon={<MonitorSmartphone />}>
            <ResponsiveDemo />
          </Card>
          <Card className="md:col-span-6 lg:col-span-5" title="Multi-Framework Support" description="One design, five targets. Switch frameworks without regenerating." icon={<Layers />}>
            <FrameworkDemo />
          </Card>
          <Card className="md:col-span-3 lg:col-span-4" title="Clean Component Architecture" description="Readable files, typed props, and a tree you would have written yourself." icon={<Box />}>
            <TreeDemo />
          </Card>
          <Card className="md:col-span-3 lg:col-span-3" title="One-Click Export" description="ZIP, GitHub, CodeSandbox, or StackBlitz." icon={<Download />}>
            <ExportDemo />
          </Card>
        </motion.div>
      </div>
    </section>
  )
}

// --- 1. Screenshot ----------------------------------------------------------

function ScreenshotDemo() {
  const [hover, setHover] = useState(false)
  const boxes = [
    { label: 'Navbar', cls: 'inset-x-[6%] top-[8%] h-[10%]' },
    { label: 'Hero', cls: 'left-[6%] top-[24%] h-[34%] w-[52%]' },
    { label: 'Image', cls: 'right-[6%] top-[24%] h-[34%] w-[32%]' },
    { label: 'Card', cls: 'left-[6%] bottom-[8%] h-[24%] w-[27%]' },
    { label: 'Card', cls: 'left-[36.5%] bottom-[8%] h-[24%] w-[27%]' },
    { label: 'Card', cls: 'right-[6%] bottom-[8%] h-[24%] w-[27%]' },
  ]
  return (
    <div className="flex h-full items-center justify-center p-6" onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <div className="relative aspect-[16/8.5] w-full max-w-xl overflow-hidden rounded-xl border border-line bg-white shadow-2xl shadow-black/20">
        <div className="absolute inset-x-[6%] top-[8%] flex h-[10%] items-center justify-between">
          <span className="h-3 w-14 rounded bg-zinc-800" />
          <span className="flex gap-2">
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-2 w-8 rounded bg-zinc-200" />
            ))}
          </span>
        </div>
        <div className="absolute top-[26%] left-[6%] w-[50%] space-y-2">
          <span className="block h-4 w-[90%] rounded bg-zinc-800" />
          <span className="block h-4 w-[70%] rounded bg-zinc-800" />
          <span className="block h-2 w-[80%] rounded bg-zinc-200" />
          <span className="mt-3 block h-6 w-24 rounded-md bg-violet-500" />
        </div>
        <div className="absolute top-[24%] right-[6%] h-[34%] w-[32%] rounded-lg bg-[linear-gradient(135deg,#ede9fe,#e0e7ff)]" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="absolute bottom-[8%] h-[24%] w-[27%] rounded-lg border border-zinc-200 p-2" style={{ left: `${6 + i * 30.5}%` }}>
            <span className="block size-4 rounded bg-violet-100" />
            <span className="mt-2 block h-1.5 w-3/4 rounded bg-zinc-300" />
          </div>
        ))}
        <AnimatePresence>
          {hover && (
            <>
              <motion.div key="scan" initial={{ top: '-20%' }} animate={{ top: '110%' }} exit={{ opacity: 0 }} transition={{ duration: 1.1, ease: 'easeInOut' }} className="absolute inset-x-0 h-1/5 bg-linear-to-b from-transparent via-violet-500/25 to-transparent" />
              {boxes.map((b, i) => (
                <motion.div
                  key={b.label + i}
                  initial={{ opacity: 0, scale: 1.06 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: 0.35 + i * 0.09 }}
                  className={cn('absolute rounded-md border-[1.5px] border-violet-500 bg-violet-500/[0.07]', b.cls)}
                >
                  <span className="absolute -top-4 left-0 rounded-sm bg-violet-600 px-1 font-mono text-[9px] leading-4 text-white">&lt;{b.label} /&gt;</span>
                </motion.div>
              ))}
            </>
          )}
        </AnimatePresence>
      </div>
      <span className={cn('absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-line bg-elevated/90 px-3 py-1 text-[11px] text-muted shadow transition-opacity backdrop-blur', hover ? 'opacity-0' : 'opacity-100')}>
        <ScanLine className="size-3" /> Hover to detect components
      </span>
    </div>
  )
}

// --- 2. Figma ---------------------------------------------------------------

const FIGMA_LAYERS = [
  { name: 'Hero', depth: 0, lines: [1, 9] },
  { name: 'Eyebrow', depth: 1, lines: [2, 2] },
  { name: 'Title', depth: 1, lines: [3, 5] },
  { name: 'Actions', depth: 1, lines: [6, 8] },
]
const FIGMA_CODE = `<section className="py-24 text-center">
  <Badge variant="outline">New release</Badge>
  <h1 className="text-5xl font-semibold">
    Ship faster
  </h1>
  <div className="mt-8 flex gap-3">
    <Button>Get started</Button>
  </div>
</section>`

function FigmaDemo() {
  const [active, setActive] = useState(2)
  const [from, to] = FIGMA_LAYERS[active].lines
  const highlight = new Set(Array.from({ length: to - from + 1 }, (_, i) => from + i))
  return (
    <div className="grid h-full grid-cols-[124px_1fr]">
      <ul className="border-r border-line/70 py-3 text-xs" aria-label="Figma layers">
        <li className="flex items-center gap-1.5 px-3 pb-2 font-mono text-[10px] text-subtle uppercase">Layers</li>
        {FIGMA_LAYERS.map((l, i) => (
          <li key={l.name}>
            <button
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
              className={cn('flex w-full items-center gap-1.5 py-1.5 pr-2 text-left transition-colors', active === i ? 'bg-accent/15 text-fg' : 'text-muted hover:text-fg')}
              style={{ paddingLeft: 12 + l.depth * 12 }}
            >
              {l.depth === 0 ? <Folder className="size-3 text-accent" /> : <span className="size-3 rounded-[3px] border border-current opacity-60" />}
              {l.name}
            </button>
          </li>
        ))}
      </ul>
      <CodeBlock code={FIGMA_CODE} lang="tsx" className="bg-transparent text-[11px]" highlightLines={highlight} />
    </div>
  )
}

// --- 3. Real-time -----------------------------------------------------------

const SWATCHES = [
  { name: 'violet', hex: '#7c3aed' },
  { name: 'blue', hex: '#2563eb' },
  { name: 'emerald', hex: '#059669' },
  { name: 'rose', hex: '#e11d48' },
]

function RealtimeDemo() {
  const [radius, setRadius] = useState(10)
  const [color, setColor] = useState(SWATCHES[0])
  return (
    <div className="flex h-full flex-col gap-4 p-5">
      <div className="flex flex-1 items-center justify-center rounded-xl border border-line bg-white">
        <motion.span layout className="px-5 py-2.5 text-sm font-semibold text-white shadow-lg" style={{ borderRadius: radius, background: color.hex, boxShadow: `0 10px 24px -10px ${color.hex}` }}>
          Get started
        </motion.span>
      </div>
      <code className="block truncate rounded-lg border border-line bg-code px-3 py-2 font-mono text-[11px]">
        <span className="tok-a">className</span>
        <span className="tok-p">=</span>
        <span className="tok-s">
          "rounded-[{radius}px] bg-{color.name}-600"
        </span>
      </code>
      <div className="flex items-center gap-3">
        <label className="flex flex-1 items-center gap-2 text-xs text-muted">
          <span className="sr-only">Border radius</span>
          <input type="range" min={0} max={24} value={radius} onChange={(e) => setRadius(+e.target.value)} className="w-full accent-[var(--accent)]" aria-label="Border radius" />
        </label>
        <div className="flex gap-1.5" role="radiogroup" aria-label="Button color">
          {SWATCHES.map((s) => (
            <button
              key={s.name}
              role="radio"
              aria-checked={color.name === s.name}
              aria-label={s.name}
              onClick={() => setColor(s)}
              className={cn('size-5 rounded-full ring-offset-2 ring-offset-surface transition', color.name === s.name && 'ring-2 ring-fg/70')}
              style={{ background: s.hex }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

// --- 4. AI edit -------------------------------------------------------------

function AiEditDemo() {
  const [phase, setPhase] = useState<'idle' | 'thinking' | 'diff' | 'applied'>('idle')
  const run = async () => {
    if (phase !== 'idle') return setPhase('idle')
    setPhase('thinking')
    await sleep(900)
    setPhase('diff')
    await sleep(1300)
    setPhase('applied')
  }
  const blue = phase === 'applied'
  return (
    <div className="flex h-full flex-col gap-3 p-5">
      <button
        onClick={run}
        className="flex items-center gap-2 self-start rounded-full border border-line bg-surface px-3 py-1.5 text-xs transition-colors hover:border-accent/50"
      >
        {phase === 'idle' ? <FileCode className="size-3.5 text-accent" /> : <RotateCcw className="size-3.5 text-muted" />}
        {phase === 'idle' ? '“Make the CTA blue”' : 'Reset'}
      </button>
      <div className="min-h-[76px] flex-1 overflow-hidden rounded-lg border border-line bg-code font-mono text-[11px] leading-5">
        <AnimatePresence mode="wait">
          {phase === 'thinking' ? (
            <motion.div key="t" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-1.5 p-3 text-muted">
              {[0, 1, 2].map((i) => (
                <motion.span key={i} className="size-1.5 rounded-full bg-accent" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 1, delay: i * 0.15 }} />
              ))}
              <span className="ml-1">Reading Button.tsx…</span>
            </motion.div>
          ) : phase === 'idle' ? (
            <motion.div key="i" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-3 py-2">
              <span className="tok-a">className</span>
              <span className="tok-p">=</span>
              <span className="tok-s">"bg-violet-600 …"</span>
            </motion.div>
          ) : (
            <motion.div key="d" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-1.5">
              <motion.div initial={{ x: -8, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="bg-danger/12 px-3 text-danger">
                − className="bg-violet-600 …"
              </motion.div>
              <motion.div initial={{ x: -8, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.15 }} className="bg-success/12 px-3 text-success">
                + className="bg-blue-600 …"
              </motion.div>
              {phase === 'applied' && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-1 px-3 pt-1 font-sans text-[10.5px] text-muted">
                  <Check className="size-3 text-success" /> Applied to 1 file
                </motion.p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="flex justify-center">
        <span className={cn('rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors duration-500', blue ? 'bg-blue-600' : 'bg-violet-600')}>Get started</span>
      </div>
    </div>
  )
}

// --- 5. Responsive ----------------------------------------------------------

function ResponsiveDemo() {
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop')
  const width = { desktop: '100%', tablet: '68%', mobile: '38%' }[device]
  const cols = { desktop: 3, tablet: 2, mobile: 1 }[device]
  return (
    <div className="flex h-full flex-col items-center gap-3 p-5">
      <Segmented
        label="Device"
        layoutId="feat-device"
        size="sm"
        value={device}
        onChange={setDevice}
        items={[
          { value: 'desktop', label: 'Desktop', icon: <Laptop />, hideLabel: true },
          { value: 'tablet', label: 'Tablet', icon: <Tablet />, hideLabel: true },
          { value: 'mobile', label: 'Mobile', icon: <Smartphone />, hideLabel: true },
        ]}
      />
      <LayoutGroup>
        <motion.div layout animate={{ width }} transition={{ type: 'spring', stiffness: 240, damping: 26 }} className="flex-1 overflow-hidden rounded-xl border border-line bg-white p-2.5">
          <motion.div layout className="mb-2 flex items-center justify-between">
            <span className="h-2 w-8 rounded bg-zinc-800" />
            {device === 'mobile' ? <span className="h-2 w-3 rounded bg-zinc-300" /> : <span className="h-2 w-14 rounded bg-zinc-200" />}
          </motion.div>
          <motion.div layout className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {[0, 1, 2].map((i) => (
              <motion.div layout key={i} className="h-9 rounded-md border border-zinc-200 bg-zinc-50 p-1.5">
                <span className="block size-2.5 rounded-sm bg-violet-200" />
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </LayoutGroup>
      <span className="font-mono text-[10.5px] text-subtle">grid-cols-1 sm:grid-cols-2 lg:grid-cols-3</span>
    </div>
  )
}

// --- 6. Frameworks ----------------------------------------------------------

const FW_CODE = {
  react: { lang: 'tsx' as const, code: `export function Card({ title }: Props) {\n  return (\n    <article className="card">\n      <h3>{title}</h3>\n    </article>\n  )\n}` },
  vue: { lang: 'vue' as const, code: `<script setup lang="ts">\ndefineProps<{ title: string }>()\n</script>\n\n<template>\n  <article class="card">\n    <h3>{{ title }}</h3>\n  </article>\n</template>` },
  angular: { lang: 'ts' as const, code: `@Component({\n  selector: 'app-card',\n  template: \`<article class="card">\n    <h3>{{ title }}</h3>\n  </article>\`,\n})\nexport class CardComponent {\n  @Input() title = ''\n}` },
  html: { lang: 'html' as const, code: `<article class="card">\n  <h3>Instant insights</h3>\n</article>` },
}

function FrameworkDemo() {
  const [fw, setFw] = useState<keyof typeof FW_CODE>('react')
  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pt-4">
        <Segmented
          label="Framework"
          layoutId="feat-fw"
          size="sm"
          value={fw}
          onChange={setFw}
          items={[
            { value: 'react', label: 'React' },
            { value: 'vue', label: 'Vue' },
            { value: 'angular', label: 'Angular' },
            { value: 'html', label: 'HTML' },
          ]}
        />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={fw} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }} className="flex-1">
          <CodeBlock code={FW_CODE[fw].code} lang={FW_CODE[fw].lang} className="bg-transparent text-[11px]" />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

// --- 7. Tree ----------------------------------------------------------------

type TreeNode = { name: string; file?: string; children?: TreeNode[] }
const TREE: TreeNode = {
  name: 'App',
  file: 'App.tsx',
  children: [
    { name: 'Navbar', file: 'Navbar.tsx', children: [{ name: 'MobileMenu' }] },
    { name: 'Hero', file: 'Hero.tsx', children: [{ name: 'Button' }, { name: 'Badge' }] },
    { name: 'FeatureGrid', file: 'FeatureGrid.tsx', children: [{ name: 'FeatureCard' }] },
  ],
}

function TreeDemo() {
  const [open, setOpen] = useState<Set<string>>(new Set(['App', 'Hero']))
  const toggle = (n: string) => setOpen((s) => (s.has(n) ? new Set([...s].filter((x) => x !== n)) : new Set([...s, n])))
  const render = (node: TreeNode, depth: number): ReactNode => {
    const isOpen = open.has(node.name)
    const has = !!node.children?.length
    return (
      <li key={node.name}>
        <button
          onClick={() => has && toggle(node.name)}
          aria-expanded={has ? isOpen : undefined}
          className={cn('flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left text-xs transition-colors hover:bg-surface-2', has ? 'text-fg' : 'text-muted')}
          style={{ paddingLeft: 8 + depth * 14 }}
        >
          <ChevronRight className={cn('size-3 shrink-0 text-subtle transition-transform', isOpen && 'rotate-90', !has && 'invisible')} />
          <span className="font-mono" style={{ color: 'var(--tok-type)' }}>
            &lt;{node.name} /&gt;
          </span>
          {node.file && (
            <span className="ml-auto flex items-center gap-1 text-[10px] text-subtle">
              <FileCode className="size-3" />
              {node.file}
            </span>
          )}
        </button>
        <AnimatePresence initial={false}>
          {has && isOpen && (
            <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              {node.children!.map((c) => render(c, depth + 1))}
            </motion.ul>
          )}
        </AnimatePresence>
      </li>
    )
  }
  return <ul className="p-3">{render(TREE, 0)}</ul>
}

// --- 8. Export --------------------------------------------------------------

function ExportDemo() {
  const [state, setState] = useState<'idle' | 'running' | 'done'>('idle')
  const [step, setStep] = useState(-1)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const targets = [
    { label: 'ZIP', icon: <Download className="size-3.5" /> },
    { label: 'GitHub', icon: <GitHubIcon className="size-3.5" /> },
    { label: 'Sandbox', icon: <Box className="size-3.5" /> },
    { label: 'Blitz', icon: <Zap className="size-3.5" /> },
  ]
  const run = () => {
    if (state === 'running') return
    if (state === 'done') {
      setState('idle')
      setStep(-1)
      return
    }
    setState('running')
    targets.forEach((_, i) => timers.current.push(setTimeout(() => setStep(i), 300 + i * 350)))
    timers.current.push(setTimeout(() => setState('done'), 300 + targets.length * 350))
  }
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-5">
      <div className="grid grid-cols-4 gap-2">
        {targets.map((t, i) => (
          <span
            key={t.label}
            className={cn(
              'flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-[10px] transition-all duration-300',
              step >= i ? 'border-accent/50 bg-accent/10 text-fg' : 'border-line text-subtle',
            )}
          >
            {step >= i ? <Check className="size-3.5 text-success" /> : t.icon}
            {t.label}
          </span>
        ))}
      </div>
      <button
        onClick={run}
        className={cn(
          'relative flex h-9 items-center gap-2 overflow-hidden rounded-lg px-4 text-xs font-semibold transition-colors',
          state === 'done' ? 'bg-success/15 text-success' : 'bg-fg text-bg hover:opacity-90',
        )}
      >
        {state === 'running' && <motion.span className="absolute inset-y-0 left-0 bg-accent/40" initial={{ width: 0 }} animate={{ width: '100%' }} transition={{ duration: 1.7, ease: 'linear' }} />}
        <span className="relative flex items-center gap-1.5">
          {state === 'done' ? <Check className="size-3.5" /> : <Download className="size-3.5" />}
          {state === 'idle' ? 'Export project' : state === 'running' ? 'Exporting…' : 'Exported — reset'}
        </span>
      </button>
    </div>
  )
}
