import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Skeleton } from '@/components/ui/misc'
import { Segmented } from '@/components/ui/segmented'
import { useElementSize } from '@/lib/hooks'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

const H = 220
const PAD = { l: 32, r: 12, t: 12, b: 26 }

export function ActivityChart() {
  const history = useStore((s) => s.history)
  const [range, setRange] = useState<'7' | '30' | '90'>('30')
  const [loading, setLoading] = useState(true)
  const [hover, setHover] = useState<number | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const { width } = useElementSize(wrapRef)

  const data = useMemo(() => {
    const days = Number(range)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const counts = new Map<string, number>()
    for (const h of history) {
      if (h.kind !== 'generate') continue
      const d = new Date(h.at)
      d.setHours(0, 0, 0, 0)
      const key = d.toISOString().slice(0, 10)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return Array.from({ length: days }, (_, i) => {
      const date = new Date(today.getTime() - (days - 1 - i) * 86_400_000)
      const key = date.toISOString().slice(0, 10)
      return { date, generations: counts.get(key) ?? 0 }
    })
  }, [history, range])

  useEffect(() => {
    setLoading(true)
    const t = setTimeout(() => setLoading(false), 260)
    return () => clearTimeout(t)
  }, [range])

  const W = Math.max(320, width)
  const max = Math.max(...data.map((d) => d.generations), 4)
  const yMax = Math.ceil(max / 4) * 4
  const x = (i: number) => PAD.l + (i / Math.max(1, data.length - 1)) * (W - PAD.l - PAD.r)
  const y = (v: number) => PAD.t + (1 - v / yMax) * (H - PAD.t - PAD.b)
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.generations).toFixed(1)}`).join(' ')
  const area = `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`
  const totalGen = data.reduce((n, d) => n + d.generations, 0)
  const ticks = Array.from({ length: 6 }, (_, k) => Math.round((k / 5) * (data.length - 1)))
  const fmt = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    const i = Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (data.length - 1))
    setHover(Math.max(0, Math.min(data.length - 1, i)))
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">Generation activity</h2>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-tight tabular-nums">{totalGen}</span>
            <span className="text-xs text-muted">{totalGen === 1 ? 'generation' : 'generations'} in the last {range} days</span>
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-3 text-[11px] text-muted sm:flex">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-accent" /> Generations
            </span>
          </div>
          <Segmented
            label="Date range"
            layoutId="chart-range"
            size="sm"
            value={range}
            onChange={setRange}
            items={[
              { value: '7', label: '7d' },
              { value: '30', label: '30d' },
              { value: '90', label: '90d' },
            ]}
          />
        </div>
      </div>
      <div ref={wrapRef} className="relative mt-4" style={{ height: H }}>
        {loading || !width ? (
          <div className="flex h-full items-end gap-1.5 pb-6 pl-8">
            {Array.from({ length: 24 }).map((_, i) => (
              <Skeleton key={i} className="flex-1 rounded-sm" />
            ))}
          </div>
        ) : (
          <>
            <svg
              width={W}
              height={H}
              viewBox={`0 0 ${W} ${H}`}
              className="overflow-visible"
              onPointerMove={onMove}
              onPointerLeave={() => setHover(null)}
              role="img"
              aria-label={`${totalGen} generations over the last ${range} days`}
            >
              <defs>
                <linearGradient id="gen-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                <g key={f}>
                  <line x1={PAD.l} x2={W - PAD.r} y1={y(yMax * f)} y2={y(yMax * f)} stroke="var(--line)" strokeDasharray={f ? '3 4' : undefined} />
                  <text x={PAD.l - 8} y={y(yMax * f) + 3} textAnchor="end" className="fill-[var(--subtle)] font-mono text-[10px]">
                    {Math.round(yMax * f)}
                  </text>
                </g>
              ))}
              {ticks.map((i) => (
                <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="fill-[var(--subtle)] text-[10px]">
                  {fmt(data[i].date)}
                </text>
              ))}
              <motion.path key={`a${range}`} d={area} fill="url(#gen-fill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />
              <motion.path key={`g${range}`} d={line} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: 'easeOut' }} />
              {hover !== null && (
                <g>
                  <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={H - PAD.b} stroke="var(--line-strong)" />
                  <circle cx={x(hover)} cy={y(data[hover].generations)} r={4.5} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
                </g>
              )}
            </svg>
            <AnimatePresence>
              {hover !== null && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={cn('pointer-events-none absolute top-0 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs shadow-xl')}
                  style={{ left: Math.min(Math.max(x(hover) - 70, 0), W - 140), width: 140 }}
                >
                  <p className="font-medium">{data[hover].date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                  <p className="mt-0.5 flex justify-between text-muted">
                    Generations <span className="font-mono text-fg">{data[hover].generations}</span>
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </div>
  )
}
