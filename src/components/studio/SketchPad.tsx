import { Eraser, PenLine, Square, Trash2, Undo2, Upload, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { Tip } from '@/components/ui/tooltip'

type Tool = 'pen' | 'rect' | 'eraser'
type Shape = { tool: Tool; points: [number, number][] }

const W = 960
const H = 560

function draw(ctx: CanvasRenderingContext2D, shapes: Shape[]) {
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#e4e4e7'
  for (let x = 20; x < W; x += 24) for (let y = 20; y < H; y += 24) ctx.fillRect(x, y, 1.6, 1.6)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const s of shapes) {
    if (!s.points.length) continue
    if (s.tool === 'rect') {
      const [a, b] = [s.points[0], s.points[s.points.length - 1]]
      ctx.strokeStyle = '#18181b'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.roundRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 8)
      ctx.stroke()
      continue
    }
    ctx.strokeStyle = s.tool === 'eraser' ? '#ffffff' : '#18181b'
    ctx.lineWidth = s.tool === 'eraser' ? 26 : 3
    ctx.beginPath()
    s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    if (s.points.length === 1) ctx.lineTo(s.points[0][0] + 0.1, s.points[0][1])
    ctx.stroke()
  }
}

export function SketchPad({ value, onChange }: { value: { dataUrl: string; shapes: number; photo?: boolean } | null; onChange: (v: { dataUrl: string; shapes: number; photo?: boolean } | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [tool, setTool] = useState<Tool>('rect')
  const [shapes, setShapes] = useState<Shape[]>([])
  const drawing = useRef<Shape | null>(null)

  const render = useCallback((list: Shape[]) => {
    const ctx = canvasRef.current?.getContext('2d')
    if (ctx) draw(ctx, list)
  }, [])

  useEffect(() => render(shapes), [render, shapes])

  const commit = (list: Shape[]) => {
    setShapes(list)
    const canvas = canvasRef.current
    if (!canvas) return
    draw(canvas.getContext('2d')!, list)
    const meaningful = list.filter((s) => s.tool !== 'eraser').length
    onChange(meaningful ? { dataUrl: canvas.toDataURL('image/png'), shapes: meaningful } : null)
  }

  const point = (e: PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]
  }

  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = { tool, points: [point(e)] }
    render([...shapes, drawing.current])
  }
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return
    const p = point(e)
    if (drawing.current.tool === 'rect') drawing.current.points = [drawing.current.points[0], p]
    else drawing.current.points.push(p)
    render([...shapes, drawing.current])
  }
  const onUp = () => {
    if (!drawing.current) return
    const s = drawing.current
    drawing.current = null
    commit([...shapes, s])
  }

  const loadPhoto = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => onChange({ dataUrl: String(reader.result), shapes: 1, photo: true })
    reader.readAsDataURL(file)
  }

  if (value?.photo) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-line bg-white">
        <img src={value.dataUrl} alt="Uploaded sketch" className="mx-auto max-h-[300px] object-contain" />
        <Button size="icon-sm" variant="secondary" className="absolute top-3 right-3" aria-label="Remove sketch photo" onClick={() => onChange(null)}>
          <X className="size-4" />
        </Button>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Segmented
          label="Drawing tool"
          layoutId="sketch-tool"
          size="sm"
          value={tool}
          onChange={setTool}
          items={[
            { value: 'rect', label: 'Box', icon: <Square /> },
            { value: 'pen', label: 'Pen', icon: <PenLine /> },
            { value: 'eraser', label: 'Eraser', icon: <Eraser /> },
          ]}
        />
        <Tip content="Undo stroke">
          <Button size="icon-sm" variant="ghost" aria-label="Undo stroke" disabled={!shapes.length} onClick={() => commit(shapes.slice(0, -1))}>
            <Undo2 className="size-4" />
          </Button>
        </Tip>
        <Tip content="Clear canvas">
          <Button size="icon-sm" variant="ghost" aria-label="Clear canvas" disabled={!shapes.length} onClick={() => commit([])}>
            <Trash2 className="size-4" />
          </Button>
        </Tip>
        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => fileRef.current?.click()}>
          <Upload className="size-3.5" /> Upload a photo instead
        </Button>
        <input ref={fileRef} type="file" accept="image/*" className="sr-only" tabIndex={-1} onChange={(e) => loadPhoto(e.target.files?.[0])} />
      </div>
      <div className="relative overflow-hidden rounded-2xl border border-line shadow-inner">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-label="Sketch canvas. Draw boxes for sections and lines for text."
          role="img"
          className="block aspect-[96/56] w-full cursor-crosshair touch-none"
        />
        {!shapes.length && (
          <p className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-center text-sm text-zinc-500">
            <span className="font-medium text-zinc-700">Sketch your layout</span>
            <span className="text-xs">Boxes become sections and cards · lines become text</span>
          </p>
        )}
      </div>
    </div>
  )
}
