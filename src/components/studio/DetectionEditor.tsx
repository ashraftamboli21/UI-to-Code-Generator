/** Displays YOLO bounding boxes on the uploaded image and lets the user adjust or draw boxes. */
import { Eye, EyeOff, MousePointer2, RotateCcw, ScanSearch, SquareDashed, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/dialog'
import { Badge, Kbd } from '@/components/ui/misc'
import { classColor, classLabel, ELEMENT_CLASSES, type Detection, type ElementClass } from '@/lib/detect'
import { cn, uid } from '@/lib/utils'

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

/** Read-only boxes, positioned in % over a `relative` wrapper that matches the image size. */
export function DetectionOverlay({ items, selected, interactive, onBoxPointerDown, onHandlePointerDown }: {
  items: Detection[]
  selected?: string | null
  interactive?: boolean
  onBoxPointerDown?: (e: PointerEvent, d: Detection) => void
  onHandlePointerDown?: (e: PointerEvent, d: Detection) => void
}) {
  return (
    <>
      {items.map((d) => {
        const color = classColor(d.label)
        const active = d.id === selected
        return (
          <div
            key={d.id}
            onPointerDown={interactive ? (e) => onBoxPointerDown?.(e, d) : undefined}
            className={cn('absolute rounded-[3px] border-2', interactive ? 'pointer-events-auto cursor-move' : 'pointer-events-none', d.source === 'manual' && 'border-dashed')}
            style={{
              left: `${d.x * 100}%`,
              top: `${d.y * 100}%`,
              width: `${d.w * 100}%`,
              height: `${d.h * 100}%`,
              borderColor: color,
              background: active ? `${color}33` : `${color}12`,
              boxShadow: active ? `0 0 0 2px #fff, 0 0 0 4px ${color}` : undefined,
              zIndex: active ? 2 : 1,
            }}
          >
            <span
              className="absolute -top-[18px] -left-[2px] rounded-t-[3px] px-1 font-mono text-[10px] leading-[16px] whitespace-nowrap text-white"
              style={{ background: color }}
            >
              {classLabel(d.label)} {d.source === 'manual' ? '· you' : d.confidence != null ? Math.round(d.confidence * 100) + '%' : ''}
            </span>
            {interactive && active && (
              <span
                onPointerDown={(e) => onHandlePointerDown?.(e, d)}
                className="absolute -right-[6px] -bottom-[6px] size-3 cursor-nwse-resize rounded-sm border-2 border-white"
                style={{ background: color }}
              />
            )}
          </div>
        )
      })}
    </>
  )
}

type Drag =
  | { kind: 'draw'; sx: number; sy: number }
  | { kind: 'move'; id: string; ox: number; oy: number }
  | { kind: 'resize'; id: string }

export function DetectionEditor({ open, onOpenChange, image, yolo, items, onApply, onRerun }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  image: string
  yolo: Detection[]
  items: Detection[]
  onApply: (items: Detection[]) => void
  onRerun: () => void
}) {
  const [boxes, setBoxes] = useState<Detection[]>(items)
  const [mode, setMode] = useState<'select' | 'draw'>('draw')
  const [drawClass, setDrawClass] = useState<ElementClass>('button')
  const [selected, setSelected] = useState<string | null>(null)
  const [threshold, setThreshold] = useState(0.25)
  const [showYolo, setShowYolo] = useState(true)
  const [draft, setDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)

  useEffect(() => {
    if (open) {
      setBoxes(items)
      setSelected(null)
    }
  }, [open, items])

  const visible = useMemo(() => boxes.filter((b) => b.source === 'manual' || (showYolo && (b.confidence ?? 1) >= threshold)), [boxes, showYolo, threshold])
  const manualCount = boxes.filter((b) => b.source === 'manual').length
  const sel = boxes.find((b) => b.id === selected) ?? null

  const point = (e: PointerEvent) => {
    const r = stageRef.current!.getBoundingClientRect()
    return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) }
  }
  const update = (id: string, patch: Partial<Detection>) => setBoxes((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)))
  const remove = (id: string) => {
    setBoxes((bs) => bs.filter((b) => b.id !== id))
    setSelected(null)
  }

  const onStageDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    stageRef.current!.setPointerCapture(e.pointerId)
    if (mode === 'draw') {
      const p = point(e)
      drag.current = { kind: 'draw', sx: p.x, sy: p.y }
      setDraft({ x: p.x, y: p.y, w: 0, h: 0 })
    } else setSelected(null)
  }
  const onBoxDown = (e: PointerEvent, d: Detection) => {
    if (mode !== 'select' || e.button !== 0) return
    e.stopPropagation()
    stageRef.current!.setPointerCapture(e.pointerId)
    const p = point(e)
    setSelected(d.id)
    drag.current = { kind: 'move', id: d.id, ox: p.x - d.x, oy: p.y - d.y }
  }
  const onHandleDown = (e: PointerEvent, d: Detection) => {
    e.stopPropagation()
    stageRef.current!.setPointerCapture(e.pointerId)
    drag.current = { kind: 'resize', id: d.id }
  }
  const onMove = (e: PointerEvent) => {
    const g = drag.current
    if (!g) return
    const p = point(e)
    if (g.kind === 'draw') setDraft({ x: Math.min(g.sx, p.x), y: Math.min(g.sy, p.y), w: Math.abs(p.x - g.sx), h: Math.abs(p.y - g.sy) })
    else {
      const b = boxes.find((x) => x.id === g.id)
      if (!b) return
      if (g.kind === 'move') update(g.id, { x: clamp(p.x - g.ox, 0, 1 - b.w), y: clamp(p.y - g.oy, 0, 1 - b.h) })
      else update(g.id, { w: Math.max(0.01, p.x - b.x), h: Math.max(0.01, p.y - b.y) })
    }
  }
  const onUp = () => {
    const g = drag.current
    drag.current = null
    if (g?.kind === 'draw' && draft) {
      if (draft.w > 0.008 && draft.h > 0.008) {
        const d: Detection = { id: uid('man'), label: drawClass, ...draft, source: 'manual' }
        setBoxes((bs) => [...bs, d])
        setSelected(d.id)
      }
      setDraft(null)
    }
  }

  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement
    if (t.tagName === 'SELECT' || t.tagName === 'INPUT') return
    if (e.key === 'v' || e.key === 'V') setMode('select')
    else if (e.key === 'b' || e.key === 'B') setMode('draw')
    else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
      e.preventDefault()
      remove(selected)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Review detected elements"
      description="YOLO boxes are solid. Draw dashed boxes over anything it missed."
      icon={<ScanSearch className="size-4" />}
      className="max-w-6xl"
    >
      <div onKeyDown={onKey} tabIndex={-1} className="grid outline-none lg:grid-cols-[minmax(0,1fr)_280px]">
        {/* Canvas */}
        <div className="min-w-0 border-b border-line lg:border-r lg:border-b-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
            <div className="flex rounded-lg border border-line bg-surface-2 p-0.5">
              {(
                [
                  ['select', <MousePointer2 key="s" className="size-3.5" />, 'Select', 'V'],
                  ['draw', <SquareDashed key="d" className="size-3.5" />, 'Draw box', 'B'],
                ] as const
              ).map(([m, icon, label, key]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  aria-pressed={mode === m}
                  className={cn('flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition', mode === m ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg')}
                >
                  {icon} {label} <Kbd className="ml-0.5 hidden sm:inline-flex">{key}</Kbd>
                </button>
              ))}
            </div>
            {mode === 'draw' && <span className="text-xs text-muted">Drag on the image to mark a <b className="text-fg">{classLabel(drawClass)}</b></span>}
          </div>
          <div className="flex max-h-[68vh] justify-center overflow-auto bg-[conic-gradient(var(--surface-2)_25%,transparent_0_50%,var(--surface-2)_0_75%,transparent_0)] bg-[length:16px_16px] p-6">
            <div
              ref={stageRef}
              onPointerDown={onStageDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              className={cn('relative h-fit touch-none select-none', mode === 'draw' ? 'cursor-crosshair' : 'cursor-default')}
            >
              <img src={image} alt="Uploaded screenshot" draggable={false} className="block max-h-[60vh] max-w-full rounded shadow-lg" />
              <div className={cn('absolute inset-0', mode === 'draw' && '[&_*]:!pointer-events-none')}>
                <DetectionOverlay items={visible} selected={selected} interactive onBoxPointerDown={onBoxDown} onHandlePointerDown={onHandleDown} />
                {draft && (
                  <div
                    className="pointer-events-none absolute border-2 border-dashed"
                    style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${draft.w * 100}%`, height: `${draft.h * 100}%`, borderColor: classColor(drawClass), background: `${classColor(drawClass)}22` }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Side panel */}
        <aside className="flex flex-col gap-5 p-4 text-sm">
          <section>
            <h4 className="mb-2 text-xs font-medium text-muted">New box type</h4>
            <div className="flex flex-wrap gap-1.5">
              {ELEMENT_CLASSES.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => {
                    setDrawClass(c.value)
                    setMode('draw')
                  }}
                  className={cn('flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs transition', drawClass === c.value ? 'border-fg/40 bg-surface-2 text-fg' : 'border-line text-muted hover:text-fg')}
                >
                  <span className="size-2 rounded-full" style={{ background: c.color }} />
                  {c.label}
                </button>
              ))}
            </div>
          </section>

          {sel && (
            <section className="rounded-xl border border-line bg-surface-2/40 p-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-medium text-muted">Selected</h4>
                <Badge tone={sel.source === 'manual' ? 'neutral' : 'success'}>{sel.source === 'manual' ? 'Added by you' : `YOLO ${Math.round((sel.confidence ?? 0) * 100)}%`}</Badge>
              </div>
              <div className="mt-2 flex gap-2">
                <select
                  value={sel.label}
                  onChange={(e) => update(sel.id, { label: e.target.value as ElementClass })}
                  className="h-8 flex-1 rounded-lg border border-line bg-surface px-2 text-xs"
                  aria-label="Element type"
                >
                  {ELEMENT_CLASSES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <Button size="icon-sm" variant="danger" aria-label="Delete box" onClick={() => remove(sel.id)}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </section>
          )}

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-medium text-muted">YOLO confidence ≥ {Math.round(threshold * 100)}%</h4>
              <button type="button" onClick={() => setShowYolo((s) => !s)} className="text-muted hover:text-fg" aria-label={showYolo ? 'Hide YOLO boxes' : 'Show YOLO boxes'}>
                {showYolo ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
              </button>
            </div>
            <input type="range" min={0} max={0.95} step={0.05} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
          </section>

          <section className="min-h-0 flex-1">
            <h4 className="mb-2 text-xs font-medium text-muted">
              Elements ({visible.length}) · {manualCount} added by you
            </h4>
            <ul className="max-h-56 space-y-0.5 overflow-y-auto pr-1 scrollbar-thin">
              {visible.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(b.id)
                      setMode('select')
                    }}
                    className={cn('flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs transition', b.id === selected ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2/60 hover:text-fg')}
                  >
                    <span className={cn('size-2.5 rounded-sm border-2', b.source === 'manual' && 'border-dashed')} style={{ borderColor: classColor(b.label) }} />
                    <span className="flex-1">{classLabel(b.label)}</span>
                    <span className="font-mono text-[10px] text-subtle">{b.source === 'manual' ? 'you' : `${Math.round((b.confidence ?? 0) * 100)}%`}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setBoxes(yolo)} disabled={!manualCount && boxes.length === yolo.length}>
              <RotateCcw className="size-3.5" /> Reset
            </Button>
            <Button size="sm" variant="ghost" onClick={onRerun}>
              <ScanSearch className="size-3.5" /> Re-run
            </Button>
          </div>
        </aside>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
        <Button size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            onApply(visible)
            onOpenChange(false)
          }}
        >
          Use {visible.length} elements
        </Button>
      </div>
    </Modal>
  )
}
