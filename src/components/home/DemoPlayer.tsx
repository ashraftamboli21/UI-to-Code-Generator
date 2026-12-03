import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowUp, Check, ImageUp, MousePointer2, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { CodeBlock } from '@/components/editor/CodeBlock'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { openUI, useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

const SCENE_MS = 3600
const SCENES = [
  { title: 'Drop in a design', caption: 'Screenshots, Figma links, sketches, or a sentence.' },
  { title: 'AI maps the layout', caption: 'Sections, components, spacing, and tokens are detected.' },
  { title: 'Clean code streams in', caption: 'Typed, responsive components — no absolute positioning.' },
  { title: 'Refine with a prompt', caption: 'Ask for changes, review the diff, apply in one click.' },
]

const CODE = `export function FeatureGrid({ items }: Props) {
  return (
    <section className="grid gap-6 md:grid-cols-3">
      {items.map((item) => (
        <FeatureCard key={item.title} {...item} />
      ))}
    </section>
  )
}`

export function DemoDialog() {
  const open = useStore((s) => s.ui.demo)
  return (
    <Modal open={open} onOpenChange={(o) => openUI('demo', o)} title="Live demo" description="See a design become production code in four steps." className="max-w-3xl">
      {open && <DemoPlayer />}
    </Modal>
  )
}

function DemoPlayer() {
  const reduce = useReducedMotion()
  const [scene, setScene] = useState(0)
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(!reduce)

  useEffect(() => {
    if (!playing) return
    let raf = 0
    let prev = performance.now()
    const tick = (now: number) => {
      const dt = now - prev
      prev = now
      setT((old) => old + dt)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing])

  useEffect(() => {
    if (t < SCENE_MS) return
    if (scene < SCENES.length - 1) {
      setScene((s) => s + 1)
      setT(0)
    } else {
      setPlaying(false)
      setT(SCENE_MS)
    }
  }, [t, scene])

  const p = Math.min(1, t / SCENE_MS)
  const finished = scene === SCENES.length - 1 && p >= 1
  const goto = (i: number) => {
    setScene(i)
    setT(0)
  }

  return (
    <div
      className="p-4 sm:p-5"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === ' ') {
          e.preventDefault()
          setPlaying((v) => !v)
        }
      }}
    >
      <div className="flex gap-1.5" role="tablist" aria-label="Demo steps">
        {SCENES.map((s, i) => (
          <button key={s.title} role="tab" aria-selected={scene === i} aria-label={`Step ${i + 1}: ${s.title}`} onClick={() => goto(i)} className="h-1 flex-1 overflow-hidden rounded-full bg-line">
            <span className="block h-full rounded-full bg-accent" style={{ width: i < scene ? '100%' : i === scene ? `${p * 100}%` : '0%' }} />
          </button>
        ))}
      </div>

      <div className="relative mt-4 aspect-[16/9] overflow-hidden rounded-2xl border border-line bg-[radial-gradient(80%_80%_at_50%_0%,color-mix(in_srgb,var(--accent)_14%,var(--surface-2)),var(--surface-2))]">
        <AnimatePresence mode="wait">
          <motion.div key={scene} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.02 }} transition={{ duration: 0.35 }} className="absolute inset-0 flex items-center justify-center p-6">
            {scene === 0 && <SceneUpload p={p} />}
            {scene === 1 && <SceneAnalyze p={p} />}
            {scene === 2 && <SceneCode p={p} />}
            {scene === 3 && <SceneRefine p={p} />}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <Button
          variant="secondary"
          size="icon-sm"
          aria-label={finished ? 'Replay' : playing ? 'Pause' : 'Play'}
          onClick={() => {
            if (finished) {
              goto(0)
              setPlaying(true)
            } else setPlaying((v) => !v)
          }}
        >
          {finished ? <RotateCcw className="size-4" /> : playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </Button>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            <span className="mr-2 font-mono text-xs text-accent">0{scene + 1}</span>
            {SCENES[scene].title}
          </p>
          <p className="truncate text-xs text-muted">{SCENES[scene].caption}</p>
        </div>
        <Button asChild variant="primary" size="sm" onClick={() => openUI('demo', false)}>
          <Link to="/playground">Try it yourself</Link>
        </Button>
      </div>
    </div>
  )
}

function SceneUpload({ p }: { p: number }) {
  const dropped = p > 0.55
  return (
    <div className="relative flex h-full w-full max-w-md items-center justify-center rounded-2xl">
      <svg aria-hidden className="absolute inset-0 size-full">
        <rect x="1" y="1" rx="18" className="dash-rect fill-none" data-active={!dropped} style={{ width: 'calc(100% - 2px)', height: 'calc(100% - 2px)', stroke: dropped ? 'var(--success)' : 'var(--accent)', strokeWidth: 2 }} />
      </svg>
      <div className="text-center">
        {dropped ? (
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex flex-col items-center gap-2">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-success/15 text-success">
              <Check className="size-6" />
            </span>
            <p className="text-sm font-medium">pricing-page.png</p>
            <p className="text-xs text-muted">1440 × 2200 · 412 KB</p>
          </motion.div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-muted">
            <ImageUp className="size-8" />
            <p className="text-sm">Drop your screenshot</p>
          </div>
        )}
      </div>
      {!dropped && (
        <motion.div className="absolute" initial={{ x: 180, y: -90, rotate: 8 }} animate={{ x: 10, y: 0, rotate: -2 }} transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}>
          <div className="h-24 w-36 rounded-lg border border-line bg-white p-2 shadow-2xl">
            <div className="h-2 w-12 rounded bg-zinc-800" />
            <div className="mt-2 grid grid-cols-3 gap-1">
              {[0, 1, 2].map((i) => (
                <div key={i} className={cn('h-12 rounded border', i === 1 ? 'border-violet-400 bg-violet-50' : 'border-zinc-200')} />
              ))}
            </div>
          </div>
          <MousePointer2 className="absolute -right-3 -bottom-3 size-5 fill-fg text-bg" />
        </motion.div>
      )}
    </div>
  )
}

function SceneAnalyze({ p }: { p: number }) {
  const boxes = ['Header', 'PlanCard', 'PlanCard', 'PlanCard']
  return (
    <div className="relative w-full max-w-lg rounded-xl border border-line bg-white p-4 shadow-2xl">
      <div className="relative">
        <div className="mx-auto h-3 w-1/2 rounded bg-zinc-800" />
        {p > 0.2 && <Tag label="Header" />}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={cn('relative h-32 rounded-lg border p-3', i === 1 ? 'border-violet-400' : 'border-zinc-200')}>
            <div className="h-2 w-10 rounded bg-zinc-400" />
            <div className="mt-2 h-5 w-14 rounded bg-zinc-800" />
            <div className="mt-3 space-y-1.5">
              {[0, 1, 2].map((k) => (
                <div key={k} className="h-1.5 rounded bg-zinc-200" />
              ))}
            </div>
            {p > 0.35 + i * 0.15 && <Tag label={boxes[i + 1]} />}
          </div>
        ))}
      </div>
      <motion.div aria-hidden className="absolute inset-x-0 h-12 bg-linear-to-b from-transparent via-violet-500/25 to-transparent" initial={{ top: '-10%' }} animate={{ top: '100%' }} transition={{ duration: 2.4, ease: 'easeInOut' }} />
    </div>
  )
}

function Tag({ label }: { label: string }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 1.08 }} animate={{ opacity: 1, scale: 1 }} className="pointer-events-none absolute -inset-1.5 rounded-lg border-[1.5px] border-violet-500 bg-violet-500/[0.06]">
      <span className="absolute -top-4 left-0 rounded-sm bg-violet-600 px-1 font-mono text-[9px] leading-4 text-white">&lt;{label} /&gt;</span>
    </motion.div>
  )
}

function SceneCode({ p }: { p: number }) {
  const n = Math.floor(Math.min(1, p * 1.25) * CODE.length)
  return (
    <div className="w-full max-w-lg overflow-hidden rounded-xl border border-line bg-code shadow-2xl">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2 font-mono text-[11px] text-muted">
        <span className="size-2 rounded-full bg-accent" /> FeatureGrid.tsx
      </div>
      <CodeBlock code={CODE.slice(0, n)} lang="tsx" caret={n < CODE.length} className="h-52 text-[12px]" />
    </div>
  )
}

function SceneRefine({ p }: { p: number }) {
  const applied = p > 0.7
  return (
    <div className="grid w-full max-w-xl gap-3 sm:grid-cols-2">
      <div className="space-y-2">
        <div className="ml-auto max-w-[90%] rounded-2xl rounded-br-md bg-accent px-3 py-2 text-xs text-white">Make the featured plan stand out more</div>
        {p > 0.25 && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-xl border border-line bg-code font-mono text-[10.5px] leading-5">
            <div className="bg-danger/12 px-2.5 text-danger">− border border-zinc-200</div>
            <div className="bg-success/12 px-2.5 text-success">+ border-2 border-violet-600 shadow-xl</div>
            <div className="flex items-center justify-between border-t border-line px-2.5 py-1.5 font-sans">
              <span className="text-muted">PlanCard.tsx</span>
              <span className={cn('flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium', applied ? 'bg-success/15 text-success' : 'bg-accent text-white')}>
                {applied ? <Check className="size-3" /> : <ArrowUp className="size-3" />}
                {applied ? 'Applied' : 'Apply'}
              </span>
            </div>
          </motion.div>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-line bg-white p-3 shadow-2xl">
        {[0, 1, 2].map((i) => (
          <motion.div key={i} animate={i === 1 && applied ? { scale: 1.06, y: -4 } : { scale: 1, y: 0 }} className={cn('h-28 rounded-lg p-2 transition-all duration-500', i === 1 && applied ? 'border-2 border-violet-600 shadow-xl shadow-violet-500/20' : 'border border-zinc-200')}>
            <div className="h-1.5 w-8 rounded bg-zinc-400" />
            <div className="mt-2 h-4 w-10 rounded bg-zinc-800" />
            <div className={cn('mt-8 h-4 rounded', i === 1 && applied ? 'bg-violet-600' : 'bg-zinc-200')} />
          </motion.div>
        ))}
      </div>
    </div>
  )
}
