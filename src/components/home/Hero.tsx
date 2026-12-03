import { animate, AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { ArrowRight, Check, Copy, MoveHorizontal, Play, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { CodeBlock } from '@/components/editor/CodeBlock'
import { Button } from '@/components/ui/button'
import { Magnetic } from '@/components/ui/effects'
import { Badge } from '@/components/ui/misc'
import { openUI } from '@/lib/store'
import { cn, copyText } from '@/lib/utils'

const HERO_CODE = `import { ArrowRight } from 'lucide-react'

export function Hero() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-24 text-center">
      <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs">
        Aurora 2.0 is live
      </span>
      <h1 className="mt-6 text-5xl font-semibold tracking-tight md:text-6xl">
        Analytics your whole team understands
      </h1>
      <p className="mx-auto mt-6 max-w-xl text-lg text-zinc-600">
        Turn raw events into clear dashboards in minutes.
      </p>
      <div className="mt-10 flex justify-center gap-3">
        <a href="/signup" className="rounded-lg bg-violet-600 px-5 py-3 text-white">
          Start free trial <ArrowRight className="size-4" />
        </a>
        <a href="/demo" className="rounded-lg border px-5 py-3">
          Book a demo
        </a>
      </div>
      <FeatureGrid items={features} />
    </section>
  )
}
`

const STAGES = [
  { at: 0, label: 'Analyzing layout' },
  { at: 18, label: 'Detecting components' },
  { at: 34, label: 'Generating React code' },
  { at: 88, label: 'Optimizing output' },
  { at: 100, label: 'Ready — 0 errors' },
]

export function Hero() {
  const lightRef = useRef<HTMLDivElement>(null)
  const frame = useRef(0)
  const reduce = useReducedMotion()
  const [demoReplay, setDemoReplay] = useState(0)

  const scrollToStudio = () => {
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const scrollToDemo = () => {
    document.getElementById('live-demo')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setDemoReplay((n) => n + 1)
  }

  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (reduce || e.pointerType !== 'mouse') return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      lightRef.current?.style.setProperty('--x', `${x}px`)
      lightRef.current?.style.setProperty('--y', `${y}px`)
      lightRef.current?.style.setProperty('opacity', '1')
    })
  }

  const words = ['Turn', 'Your', 'Designs']
  return (
    <section onPointerMove={onMove} onPointerLeave={() => lightRef.current?.style.setProperty('opacity', '0')} className="relative isolate -mt-16 overflow-hidden pt-16">
      <div aria-hidden className="absolute inset-0 -z-10 animate-grid-pan bg-grid [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black_30%,transparent_75%)]" />
      <div aria-hidden className="absolute -top-40 left-1/2 -z-10 h-[620px] w-[1100px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--accent)_32%,transparent),color-mix(in_srgb,var(--accent-2)_12%,transparent)_55%,transparent)] blur-2xl" />
      <div
        ref={lightRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500"
        style={{ background: 'radial-gradient(520px circle at var(--x, 50%) var(--y, 30%), color-mix(in srgb, var(--accent) 14%, transparent), transparent 60%)' } as CSSProperties}
      />

      <div className="mx-auto max-w-7xl px-4 pt-16 text-center sm:px-6 sm:pt-24">
        <h1 className="mx-auto max-w-4xl text-[2.9rem] leading-[1.02] font-semibold tracking-[-0.045em] text-balance sm:text-7xl lg:text-[5.4rem]">
          <span className="sr-only">Turn Your Designs Into Code.</span>
          <span aria-hidden>
            {words.map((w, i) => (
              <motion.span
                key={w}
                className="text-gradient inline-block pr-[0.22em]"
                initial={reduce ? false : { opacity: 0, y: 24, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.7, delay: 0.08 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
              >
                {w}
              </motion.span>
            ))}
            <motion.span
              className="text-gradient-accent inline-block"
              initial={reduce ? false : { opacity: 0, y: 24, filter: 'blur(8px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.7, delay: 0.32, ease: [0.16, 1, 0.3, 1] }}
            >
              Into Code.
            </motion.span>
          </span>
        </h1>

        <p className="mx-auto mt-7 max-w-2xl text-base leading-7 text-muted sm:text-lg">
          From pixels to production. Transform any UI design into clean, responsive, and editable frontend code using AI.
        </p>

        <motion.div
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <Magnetic>
            <Button asChild variant="primary" size="lg" className="group h-12 px-6">
              <a
                href="#studio"
                onClick={(e) => {
                  e.preventDefault()
                  scrollToStudio()
                }}
              >
                Start Building for Free
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </a>
            </Button>
          </Magnetic>
          <Magnetic strength={0.2}>
            <Button variant="secondary" size="lg" className="h-12 px-5" onClick={scrollToDemo}>
              <span className="flex size-6 items-center justify-center rounded-full bg-fg text-bg">
                <Play className="size-3 translate-x-px fill-current" />
              </span>
              Watch Live Demo
            </Button>
          </Magnetic>
        </motion.div>
      </div>

      <motion.div
        id="live-demo"
        initial={reduce ? false : { opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto mt-16 max-w-6xl scroll-mt-24 px-4 sm:px-6"
      >
        <ConversionDemo replaySignal={demoReplay} />
      </motion.div>

    </section>
  )
}

// ---------------------------------------------------------------------------

function stageAt(p: number) {
  let idx = 0
  STAGES.forEach((s, i) => p >= s.at && (idx = i))
  return idx
}

export function ConversionDemo({ replaySignal = 0 }: { replaySignal?: number }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const codeScroll = useRef<HTMLDivElement>(null)
  const inView = useInView(rootRef, { once: true, margin: '-80px' })
  const reduce = useReducedMotion()
  const [progress, setProgress] = useState(0)
  const [run, setRun] = useState(0)
  const [split, setSplit] = useState(100)
  const [touched, setTouched] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!inView) return
    if (reduce) {
      setProgress(100)
      setSplit(50)
      return
    }
    setProgress(0)
    setSplit(100)
    setTouched(false)
    let raf = 0
    const start = performance.now()
    const tick = (t: number) => {
      const p = Math.min(100, ((t - start) / 5600) * 100)
      setProgress(Math.round(p * 2) / 2)
      if (p < 100) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [inView, run, replaySignal, reduce])

  useEffect(() => {
    if (progress < 100 || touched || reduce) return
    const controls = animate(100, 52, { duration: 1.1, ease: [0.65, 0, 0.35, 1], onUpdate: setSplit })
    return () => controls.stop()
  }, [progress, touched, reduce])

  const typed = progress < 34 ? 0 : progress >= 88 ? HERO_CODE.length : Math.floor(((progress - 34) / 54) * HERO_CODE.length)
  const code = HERO_CODE.slice(0, typed)
  const typing = typed > 0 && typed < HERO_CODE.length
  const typingLine = code.split('\n').length

  useEffect(() => {
    const el = codeScroll.current
    if (el && typing) el.scrollTop = Math.max(0, typingLine * 20 - el.clientHeight + 60)
  }, [typingLine, typing])

  const stage = stageAt(progress)
  const done = progress >= 100

  const copy = async () => {
    const ok = await copyText(HERO_CODE)
    if (!ok) return toast.error('Couldn’t access the clipboard')
    setCopied(true)
    toast.success('Copied Hero.tsx', { description: `${HERO_CODE.split('\n').length} lines of React + Tailwind` })
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div ref={rootRef} className="relative">
      <div aria-hidden className="absolute -inset-x-10 -inset-y-8 -z-10 rounded-[40px] bg-[radial-gradient(60%_60%_at_50%_40%,var(--glow),transparent_70%)] opacity-70 blur-2xl" />
      <div className="relative rounded-[22px] border border-line bg-surface/70 p-2 shadow-[0_40px_120px_-40px_rgb(0_0_0/0.7)] backdrop-blur-xl">
        <div className="grid gap-2 lg:grid-cols-[minmax(0,1fr)_132px_minmax(0,1fr)]">
          {/* Design */}
          <Window
            title="Aurora — Landing / Desktop"
            badge={<Badge className="font-mono">1440 × 900</Badge>}
            right={
              <span className="hidden items-center gap-1 text-[11px] text-subtle sm:flex">
                <MoveHorizontal className="size-3" /> Drag to compare
              </span>
            }
          >
            <CompareSlider
              split={split}
              onChange={(v) => {
                setTouched(true)
                setSplit(v)
              }}
              design={<MiniHero variant="design" detect={progress >= 18} scanning={progress > 0 && progress < 18} />}
              output={<MiniHero variant="output" />}
              enabled={done}
            />
          </Window>

          {/* Processor */}
          <Processor progress={progress} stage={stage} />

          {/* Code */}
          <Window
            title="Hero.tsx"
            mono
            badge={<Badge tone="accent">React · Tailwind</Badge>}
            right={
              <Button size="xs" variant="ghost" onClick={copy} disabled={!done} aria-label="Copy code" className="text-muted">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={copied ? 'y' : 'n'} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} className="flex items-center gap-1">
                    {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </motion.span>
                </AnimatePresence>
              </Button>
            }
          >
            <div ref={codeScroll} className="relative h-[330px] overflow-hidden bg-code sm:h-[380px]">
              {typed === 0 ? (
                <div className="space-y-2.5 p-5">
                  {[62, 40, 78, 55, 70, 34, 66].map((w, i) => (
                    <div key={i} className="skeleton h-3 rounded" style={{ width: `${w}%`, animationDelay: `${i * 80}ms` }} />
                  ))}
                </div>
              ) : (
                <CodeBlock code={code} lang="tsx" caret={typing} className="overflow-visible text-[11.5px] sm:text-[12px]" highlightLines={typing ? new Set([typingLine]) : undefined} />
              )}
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-t from-code to-transparent" />
            </div>
            <div className="flex items-center justify-between border-t border-line px-3 py-2 font-mono text-[10.5px] text-subtle">
              <span className="flex items-center gap-1.5">
                <span className={cn('size-1.5 rounded-full', done ? 'bg-success' : 'animate-pulse bg-accent')} />
                {done ? '0 problems · 32 lines' : `${Math.round(progress)}% · streaming`}
              </span>
              {done ? (
                <button onClick={() => setRun((r) => r + 1)} className="flex items-center gap-1 text-muted transition-colors hover:text-fg">
                  <RotateCcw className="size-3" /> Replay
                </button>
              ) : (
                <span>UTF-8 · TSX</span>
              )}
            </div>
          </Window>
        </div>
      </div>

      <div className="pointer-events-none absolute -bottom-5 left-6 hidden animate-float sm:block">
        <div className="flex items-center gap-2 rounded-xl border border-line bg-elevated/90 px-3 py-2 text-xs shadow-xl backdrop-blur">
          <span className="flex size-6 items-center justify-center rounded-lg bg-success/15 text-success">
            <Check className="size-3.5" />
          </span>
          <span>
            <span className="font-semibold">98.4%</span> <span className="text-muted">visual match</span>
          </span>
        </div>
      </div>
      <div className="pointer-events-none absolute -top-4 right-8 hidden animate-float [animation-delay:-3s] sm:block">
        <div className="flex items-center gap-2 rounded-xl border border-line bg-elevated/90 px-3 py-2 text-xs shadow-xl backdrop-blur">
          <span className="size-2 rounded-full bg-accent" />
          <span className="text-muted">Responsive · Accessible · Typed</span>
        </div>
      </div>
    </div>
  )
}

function Window({ title, badge, right, mono, children }: { title: string; badge?: ReactNode; right?: ReactNode; mono?: boolean; children: ReactNode }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex h-10 items-center gap-2.5 border-b border-line px-3">
        <span className="flex gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-[#ff5f57]" />
          <span className="size-2.5 rounded-full bg-[#febc2e]" />
          <span className="size-2.5 rounded-full bg-[#28c840]" />
        </span>
        <span className={cn('truncate text-xs text-muted', mono && 'font-mono')}>{title}</span>
        {badge}
        <span className="ml-auto">{right}</span>
      </div>
      {children}
    </div>
  )
}

function Processor({ progress, stage }: { progress: number; stage: number }) {
  const R = 42
  const C = 2 * Math.PI * R
  const active = progress > 0 && progress < 100
  return (
    <div className="relative flex items-center justify-center gap-4 py-4 lg:flex-col lg:py-0">
      <div aria-hidden className="absolute inset-y-1/2 right-0 left-0 hidden h-px lg:block">
        <div className="h-px w-full bg-linear-to-r from-transparent via-line-strong to-transparent" />
        {active && (
          <>
            <span className="absolute -top-[3px] left-0 size-[7px] animate-[beam_1.4s_linear_infinite] rounded-full bg-accent shadow-[0_0_12px_var(--accent)]" />
            <span className="absolute -top-[3px] left-0 size-[7px] animate-[beam_1.4s_linear_infinite] rounded-full bg-accent-2 shadow-[0_0_12px_var(--accent-2)] [animation-delay:-0.7s]" />
          </>
        )}
      </div>
      <div className="relative">
        <div className={cn('absolute -inset-3 rounded-full bg-[conic-gradient(from_0deg,transparent,var(--accent),transparent_40%,var(--accent-2),transparent_80%)] opacity-0 blur-md transition-opacity duration-500', active && 'animate-spin-slow opacity-70')} />
        <div className="relative flex size-[104px] items-center justify-center rounded-full border border-line bg-elevated shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_20px_40px_-20px_var(--glow)]">
          <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden>
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--line)" strokeWidth="3" />
            <circle cx="50" cy="50" r={R} fill="none" stroke="url(#ring)" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress / 100)} />
            <defs>
              <linearGradient id="ring" x1="0" x2="1">
                <stop offset="0%" stopColor="#a78bfa" />
                <stop offset="100%" stopColor="#6366f1" />
              </linearGradient>
            </defs>
          </svg>
          <div className="text-center" role="status" aria-live="polite" aria-label={`Conversion ${Math.round(progress)}% — ${STAGES[stage].label}`}>
            {progress >= 100 ? (
              <motion.span initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex size-9 items-center justify-center rounded-full bg-success/15 text-success">
                <Check className="size-5" />
              </motion.span>
            ) : (
              <span className="block font-mono text-sm font-semibold tabular-nums">{Math.round(progress)}%</span>
            )}
          </div>
        </div>
      </div>
      <div className="min-w-0 text-left lg:text-center">
        <AnimatePresence mode="wait">
          <motion.p key={stage} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="text-xs font-medium lg:max-w-[120px]">
            {STAGES[stage].label}
          </motion.p>
        </AnimatePresence>
        <div className="mt-2 flex gap-1 lg:justify-center" aria-hidden>
          {STAGES.slice(0, 4).map((s, i) => (
            <span key={s.at} className={cn('h-1 w-4 rounded-full transition-colors duration-300', i < stage || progress >= 100 ? 'bg-accent' : i === stage && active ? 'bg-accent/50' : 'bg-line')} />
          ))}
        </div>
      </div>
    </div>
  )
}

function CompareSlider({ split, onChange, design, output, enabled }: { split: number; onChange: (v: number) => void; design: ReactNode; output: ReactNode; enabled: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const setFrom = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect()
    onChange(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)))
  }
  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 4
    if (e.key === 'ArrowLeft') onChange(Math.max(0, split - step))
    else if (e.key === 'ArrowRight') onChange(Math.min(100, split + step))
    else if (e.key === 'Home') onChange(0)
    else if (e.key === 'End') onChange(100)
    else return
    e.preventDefault()
  }
  return (
    <div
      ref={ref}
      className={cn('relative h-[330px] touch-pan-y overflow-hidden select-none sm:h-[380px]', enabled && 'cursor-ew-resize')}
      onPointerDown={(e) => {
        if (!enabled) return
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        setFrom(e.clientX)
      }}
      onPointerMove={(e) => dragging.current && setFrom(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    >
      <div className="absolute inset-0">{design}</div>
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
        {output}
      </div>
      <span className="pointer-events-none absolute top-3 left-3 rounded-md bg-black/60 px-2 py-0.5 font-mono text-[10px] text-white backdrop-blur">Design</span>
      <span className={cn('pointer-events-none absolute top-3 right-3 rounded-md bg-accent px-2 py-0.5 font-mono text-[10px] text-white transition-opacity', split > 92 ? 'opacity-0' : 'opacity-100')}>
        Output
      </span>
      <div className="pointer-events-none absolute inset-y-0" style={{ left: `${split}%` }}>
        <div className={cn('absolute inset-y-0 -left-px w-0.5 bg-white shadow-[0_0_12px_rgb(0_0_0/0.4)] transition-opacity', split >= 99.5 ? 'opacity-0' : 'opacity-100')} />
        <div
          role="slider"
          tabIndex={enabled ? 0 : -1}
          aria-label="Compare design and generated output"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(split)}
          aria-disabled={!enabled}
          onKeyDown={onKey}
          className={cn(
            'pointer-events-auto absolute top-1/2 -left-4 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/70 bg-white text-zinc-900 shadow-lg transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-accent',
            split >= 99.5 ? 'opacity-0' : 'opacity-100',
          )}
        >
          <MoveHorizontal className="size-4" />
        </div>
      </div>
    </div>
  )
}

const cq = (n: number) => `${n}cqw`

/** Miniature landing page used for both the "design" and the rendered "output" layers. */
function MiniHero({ variant, detect, scanning }: { variant: 'design' | 'output'; detect?: boolean; scanning?: boolean }) {
  const design = variant === 'design'
  const box = (label: string, delay: number, children: ReactNode, className?: string) => (
    <div className={cn('relative', className)}>
      {design && (
        <motion.div
          aria-hidden
          initial={false}
          animate={{ opacity: detect ? 1 : 0, scale: detect ? 1 : 1.04 }}
          transition={{ delay: detect ? delay : 0, duration: 0.35 }}
          className="pointer-events-none absolute -inset-[1.2cqw] rounded-[1cqw] border border-dashed border-accent bg-accent/[0.06]"
        >
          <span className="absolute -top-[2.6cqw] left-0 rounded-sm bg-accent px-[0.8cqw] font-mono text-white" style={{ fontSize: cq(1.7), lineHeight: cq(2.6) }}>
            {label}
          </span>
        </motion.div>
      )}
      {children}
    </div>
  )
  return (
    <div className={cn('@container relative h-full w-full overflow-hidden', design ? 'bg-[#f4f4f5]' : 'bg-white')}>
      {design && <div aria-hidden className="absolute inset-0 bg-[radial-gradient(#d4d4d8_1px,transparent_1px)] bg-[length:14px_14px] opacity-60" />}
      {!design && <div aria-hidden className="absolute -top-1/3 left-1/2 h-2/3 w-2/3 -translate-x-1/2 rounded-full bg-violet-400/25 blur-3xl" />}
      <div className={cn('absolute inset-[4cqw] flex flex-col', design && 'rounded-[1cqw] bg-white shadow-sm ring-1 ring-zinc-200')} style={{ padding: cq(3.2) }}>
        {box(
          '<Navbar />',
          0,
          <div className="flex items-center justify-between">
            <div className="flex items-center" style={{ gap: cq(1.2) }}>
              <span className={cn('rounded-[0.8cqw]', design ? 'bg-zinc-300' : 'bg-violet-600')} style={{ width: cq(3.4), height: cq(3.4) }} />
              <span className="font-semibold text-zinc-900" style={{ fontSize: cq(2.6) }}>
                Aurora
              </span>
            </div>
            <div className="flex items-center" style={{ gap: cq(3) }}>
              {['Product', 'Docs'].map((l) => (
                <span key={l} className={design ? 'rounded-sm bg-zinc-200 text-transparent' : 'text-zinc-500'} style={{ fontSize: cq(1.9) }}>
                  {l}
                </span>
              ))}
              <span className={cn('rounded-[0.9cqw] font-semibold', design ? 'bg-zinc-800 text-white' : 'bg-zinc-900 text-white')} style={{ fontSize: cq(1.8), padding: `${cq(0.8)} ${cq(1.8)}` }}>
                Sign up
              </span>
            </div>
          </div>,
        )}
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          {box(
            '<Hero />',
            0.12,
            <div className="flex flex-col items-center">
              <span className={cn('inline-flex items-center rounded-full border', design ? 'border-zinc-300 text-zinc-500' : 'border-violet-200 bg-violet-50 text-violet-700')} style={{ fontSize: cq(1.7), padding: `${cq(0.5)} ${cq(1.6)}`, gap: cq(0.8) }}>
                Aurora 2.0 is live
              </span>
              <p
                className={cn('font-semibold tracking-tight', design ? 'text-zinc-800' : 'bg-linear-to-b from-zinc-950 to-zinc-600 bg-clip-text text-transparent')}
                style={{ fontSize: cq(5.6), lineHeight: 1.05, marginTop: cq(2.4), letterSpacing: '-0.04em' }}
              >
                Analytics your whole
                <br />
                team understands
              </p>
              <p className="text-zinc-500" style={{ fontSize: cq(2), marginTop: cq(1.8) }}>
                Turn raw events into clear dashboards in minutes.
              </p>
              {design && detect && (
                <span aria-hidden className="mt-[1cqw] font-mono text-rose-500" style={{ fontSize: cq(1.5) }}>
                  Inter Semibold · 56/60 · −4%
                </span>
              )}
            </div>,
          )}
          {box(
            '<Button />',
            0.24,
            <div className="flex" style={{ gap: cq(1.6), marginTop: cq(3) }}>
              <span className={cn('inline-flex items-center rounded-[1cqw] font-semibold text-white', design ? 'bg-zinc-500' : 'bg-violet-600 shadow-[0_8px_20px_-8px_rgb(124_58_237/0.8)]')} style={{ fontSize: cq(1.9), padding: `${cq(1.3)} ${cq(2.4)}`, gap: cq(0.8) }}>
                Start free trial <ArrowRight style={{ width: cq(2), height: cq(2) }} />
              </span>
              <span className="inline-flex items-center rounded-[1cqw] border border-zinc-300 bg-white font-semibold text-zinc-800" style={{ fontSize: cq(1.9), padding: `${cq(1.3)} ${cq(2.4)}` }}>
                Book a demo
              </span>
            </div>,
          )}
        </div>
        {box(
          '<FeatureGrid />',
          0.36,
          <div className="grid grid-cols-3" style={{ gap: cq(1.8) }}>
            {['Instant insights', 'Shared spaces', 'SOC 2 ready'].map((t, i) => (
              <div key={t} className={cn('rounded-[1.2cqw] border text-left', design ? 'border-zinc-200 bg-zinc-50' : 'border-zinc-200 bg-white shadow-sm')} style={{ padding: cq(1.8) }}>
                <span className={cn('block rounded-[0.8cqw]', design ? 'bg-zinc-200' : ['bg-violet-100', 'bg-indigo-100', 'bg-fuchsia-100'][i])} style={{ width: cq(3.6), height: cq(3.6) }} />
                <span className="mt-[1.2cqw] block font-semibold text-zinc-800" style={{ fontSize: cq(1.8) }}>
                  {t}
                </span>
                <span className="mt-[0.8cqw] block rounded-sm bg-zinc-200" style={{ height: cq(1), width: '80%' }} />
              </div>
            ))}
          </div>,
        )}
      </div>
      {design && detect && (
        <>
          <span aria-hidden className="absolute top-[4cqw] bottom-[4cqw] left-[2cqw] w-px bg-rose-400/70" />
          <span aria-hidden className="absolute left-[0.4cqw] top-1/2 -translate-y-1/2 -rotate-90 font-mono text-rose-500" style={{ fontSize: cq(1.4) }}>
            900
          </span>
        </>
      )}
      {scanning && <div aria-hidden className="absolute inset-x-0 h-1/4 animate-scan bg-linear-to-b from-transparent via-accent/25 to-transparent" />}
    </div>
  )
}
