import { AnimatePresence, motion } from 'motion/react'
import {
  CircleExclamationPoint,
  Code,
  Crosshair,
  Laptop,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SiteRenderer } from '@/components/site/SiteRenderer'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/misc'
import { Segmented } from '@/components/ui/segmented'
import { Tip } from '@/components/ui/tooltip'
import { useElementSize } from '@/lib/hooks'
import { cn, modKey, slugify } from '@/lib/utils'
import { fileName, useWorkspace } from './context'

type Device = 'desktop' | 'tablet' | 'mobile'
const DEVICES: Record<Device, { w: number; h: number | null; label: string }> = {
  desktop: { w: 1280, h: null, label: 'Desktop' },
  tablet: { w: 820, h: 1180, label: 'Tablet' },
  mobile: { w: 390, h: 844, label: 'Mobile' },
}
const ZOOMS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.25, 1.5]

type Box = { left: number; top: number; width: number; height: number }
type Info = { node: string; component: string; tag: string; w: number; h: number; styles: [string, string][] }

export function PreviewPanel() {
  const ws = useWorkspace()
  const canvasRef = useRef<HTMLDivElement>(null)
  const scrollerRef = useRef<HTMLDivElement>(null)
  const { width: cw, height: ch } = useElementSize(canvasRef)
  const [device, setDevice] = useState<Device>('desktop')
  const [zoom, setZoom] = useState<number | 'fit'>('fit')
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [hoverBox, setHoverBox] = useState<(Box & { label: string }) | null>(null)
  const [selBox, setSelBox] = useState<Box | null>(null)
  const [info, setInfo] = useState<Info | null>(null)

  const d = DEVICES[device]
  const pad = device === 'desktop' ? 32 : 48
  const chrome = 36
  const fit = cw ? Math.min(1, (cw - pad) / d.w, d.h ? (ch - pad - chrome) / d.h : 1) : 0
  const scale = zoom === 'fit' ? fit : zoom
  const frameH = d.h ?? Math.max(480, (ch - pad - chrome) / (scale || 1))

  useEffect(() => {
    if (!fullscreen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setFullscreen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fullscreen])

  const refresh = () => {
    setLoading(true)
    setHoverBox(null)
    setTimeout(() => {
      setRefreshKey((k) => k + 1)
      setLoading(false)
    }, 650)
  }

  const boxFor = useCallback((el: Element): Box => {
    const c = canvasRef.current!.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    return { left: r.left - c.left, top: r.top - c.top, width: r.width, height: r.height }
  }, [])

  const findSelected = useCallback(() => {
    if (!ws.selected || !scrollerRef.current) return null
    return scrollerRef.current.querySelector(`[data-node="${ws.selected.node}"][data-component="${ws.selected.component}"]`) ?? scrollerRef.current.querySelector(`[data-node="${ws.selected.node}"]`)
  }, [ws.selected])

  const describe = useCallback(
    (el: Element): Info => {
      const cs = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      const styles: [string, string][] = [
        ['display', cs.display],
        ['font', `${cs.fontSize} / ${cs.lineHeight} · ${cs.fontWeight}`],
        ['color', cs.color],
        ['background', cs.backgroundColor],
        ['padding', cs.padding],
        ['radius', cs.borderRadius],
      ]
      return {
        node: el.getAttribute('data-node') ?? '',
        component: el.getAttribute('data-component') ?? '',
        tag: el.tagName.toLowerCase(),
        w: Math.round(r.width / (scale || 1)),
        h: Math.round(r.height / (scale || 1)),
        styles,
      }
    },
    [scale],
  )

  // Keep the selection outline in sync with scrolling, resizing, and re-renders.
  const syncSelection = useCallback(() => {
    const el = findSelected()
    setSelBox(el ? boxFor(el) : null)
    if (el) setInfo(describe(el))
  }, [findSelected, boxFor, describe])

  useLayoutEffect(() => {
    if (!ws.selected) {
      setSelBox(null)
      setInfo(null)
      return
    }
    const el = findSelected()
    if (el && scrollerRef.current) {
      const s = scrollerRef.current
      const top = (el as HTMLElement).offsetTop
      if (top < s.scrollTop || top > s.scrollTop + s.clientHeight - 80) s.scrollTo({ top: Math.max(0, top - 40), behavior: 'smooth' })
    }
    const t = setTimeout(syncSelection, 320)
    syncSelection()
    return () => clearTimeout(t)
  }, [ws.selected, syncSelection, scale, device, refreshKey, ws.previewConfig])

  const onMove = (e: React.PointerEvent) => {
    if (!ws.inspect) return
    const el = (e.target as Element).closest('[data-node]')
    if (!el || !scrollerRef.current?.contains(el)) return setHoverBox(null)
    setHoverBox({ ...boxFor(el), label: `${el.getAttribute('data-component')} · ${el.tagName.toLowerCase()}.${el.getAttribute('data-node')}` })
  }

  const onClickCapture = (e: React.MouseEvent) => {
    if (!ws.inspect) return
    e.preventDefault()
    e.stopPropagation()
    const el = (e.target as Element).closest('[data-node]')
    if (!el) return
    ws.select({ node: el.getAttribute('data-node')!, component: el.getAttribute('data-component')! })
  }

  const step = (dir: 1 | -1) => {
    const cur = scale
    const next = dir > 0 ? ZOOMS.find((z) => z > cur + 0.001) : [...ZOOMS].reverse().find((z) => z < cur - 0.001)
    if (next) setZoom(next)
  }

  const url = `${slugify(ws.project.config.brand) || 'app'}.preview.app`

  return (
    <div className={cn('flex h-full min-h-0 flex-col bg-surface', fullscreen && 'fixed inset-0 z-[70]')}>
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-line px-2.5">
        <Segmented
          label="Viewport"
          layoutId="preview-device"
          size="sm"
          value={device}
          onChange={(v) => {
            setDevice(v)
            setZoom('fit')
          }}
          items={[
            { value: 'desktop', label: 'Desktop', icon: <Laptop />, hideLabel: true },
            { value: 'tablet', label: 'Tablet', icon: <Tablet />, hideLabel: true },
            { value: 'mobile', label: 'Mobile', icon: <Smartphone />, hideLabel: true },
          ]}
        />
        <span className="hidden font-mono text-[11px] text-subtle xl:inline">
          {d.w} × {d.h ?? 'auto'}
        </span>
        <div className="ml-auto flex items-center gap-0.5">
          <Tip content="Zoom out">
            <Button size="icon-xs" variant="ghost" aria-label="Zoom out" onClick={() => step(-1)} disabled={scale <= ZOOMS[0]}>
              <Minus className="size-3.5" />
            </Button>
          </Tip>
          <Tip content={zoom === 'fit' ? 'Fitted to panel — click for 100%' : 'Fit to panel'}>
            <button onClick={() => setZoom(zoom === 'fit' ? 1 : 'fit')} className="h-7 min-w-12 rounded-md px-1.5 font-mono text-[11px] text-muted tabular-nums hover:bg-surface-2 hover:text-fg">
              {zoom === 'fit' ? 'Fit' : `${Math.round(scale * 100)}%`}
            </button>
          </Tip>
          <Tip content="Zoom in">
            <Button size="icon-xs" variant="ghost" aria-label="Zoom in" onClick={() => step(1)} disabled={scale >= ZOOMS[ZOOMS.length - 1]}>
              <Plus className="size-3.5" />
            </Button>
          </Tip>
          <span className="mx-1 h-4 w-px bg-line" />
          <Tip content="Refresh preview">
            <Button size="icon-xs" variant="ghost" aria-label="Refresh preview" onClick={refresh}>
              <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
            </Button>
          </Tip>
          <Tip content={ws.inspect ? 'Stop inspecting' : 'Inspect elements'} kbd={[modKey, 'I']}>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-pressed={ws.inspect}
              aria-label="Inspect elements"
              onClick={() => {
                ws.setInspect((v) => !v)
                setHoverBox(null)
              }}
              className={cn(ws.inspect && 'bg-accent/15 text-accent hover:bg-accent/20 hover:text-accent')}
            >
              <Crosshair className="size-3.5" />
            </Button>
          </Tip>
          <Tip content={fullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'}>
            <Button size="icon-xs" variant="ghost" aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} onClick={() => setFullscreen((f) => !f)}>
              {fullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            </Button>
          </Tip>
        </div>
      </div>

      <div
        ref={canvasRef}
        className={cn('relative min-h-0 flex-1 overflow-hidden bg-dots', ws.inspect && '[&_*]:!cursor-crosshair')}
        onPointerMove={onMove}
        onPointerLeave={() => setHoverBox(null)}
      >
        {ws.previewBroken && (
          <div role="alert" className="absolute top-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-danger/30 bg-elevated/95 py-1.5 pr-1.5 pl-3 text-xs shadow-xl backdrop-blur">
            <CircleExclamationPoint className="size-3.5 text-danger" />
            <span>
              Showing last valid build · {ws.previewBroken.count} {ws.previewBroken.count === 1 ? 'problem' : 'problems'} in <span className="font-mono">{fileName(ws.previewBroken.path)}</span>
            </span>
            <Button size="xs" variant="secondary" onClick={() => ws.openFile(ws.previewBroken!.path, ws.problems[ws.previewBroken!.path][0].line)}>
              Show
            </Button>
          </div>
        )}
        {scale > 0 && (
          <div className="absolute inset-0 flex justify-center overflow-auto scrollbar-thin" style={{ padding: pad / 2 }}>
            <div className="shrink-0" style={{ width: d.w * scale }}>
              <div
                className={cn('overflow-hidden border border-line bg-white shadow-[0_30px_80px_-30px_rgb(0_0_0/0.5)]', device === 'desktop' ? 'rounded-xl' : 'rounded-[28px] border-[6px] border-zinc-800')}
              >
                {device === 'desktop' && (
                  <div className="flex items-center gap-2 border-b border-zinc-200 bg-zinc-100 px-3" style={{ height: chrome }}>
                    <span className="flex gap-1.5" aria-hidden>
                      <span className="size-2.5 rounded-full bg-zinc-300" />
                      <span className="size-2.5 rounded-full bg-zinc-300" />
                      <span className="size-2.5 rounded-full bg-zinc-300" />
                    </span>
                    <span className="mx-auto flex max-w-xs flex-1 items-center justify-center gap-1.5 truncate rounded-md bg-white px-3 py-1 text-[11px] text-zinc-500">
                      <Lock className="size-2.5" />
                      {url}
                    </span>
                  </div>
                )}
                <div style={{ height: frameH * scale, width: d.w * scale }} className="relative overflow-hidden">
                  <div
                    ref={scrollerRef}
                    data-site-scroll
                    onClickCapture={onClickCapture}
                    onScroll={() => {
                      setHoverBox(null)
                      if (ws.selected) syncSelection()
                    }}
                    className="absolute top-0 left-0 overflow-y-auto overflow-x-auto bg-white"
                    style={{ width: d.w, height: frameH, transform: `scale(${scale})`, transformOrigin: 'top left', ['--frame-h' as string]: `${frameH}px` }}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {loading ? (
                        <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6 p-10">
                          <Skeleton className="h-8 w-1/3 !bg-zinc-100" />
                          <Skeleton className="mx-auto h-14 w-2/3 !bg-zinc-100" />
                          <Skeleton className="mx-auto h-5 w-1/2 !bg-zinc-100" />
                          <div className="grid grid-cols-3 gap-6 pt-8">
                            {[0, 1, 2].map((i) => (
                              <Skeleton key={i} className="h-40 !bg-zinc-100" />
                            ))}
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div key={refreshKey} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
                          {ws.project.previewHtml ? (
                            <iframe
                              title={`${ws.project.name} generated preview`}
                              srcDoc={ws.files['index.html'] ?? ws.project.previewHtml}
                              sandbox="allow-forms"
                              style={{ width: d.w, height: frameH }}
                              className="block border-0 bg-white"
                            />
                          ) : (
                            <SiteRenderer config={ws.previewConfig} responsive={ws.project.options.responsive} />
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {ws.inspect && hoverBox && (
          <div aria-hidden className="pointer-events-none absolute z-10 rounded-[3px] border border-sky-400 bg-sky-400/10" style={hoverBox}>
            <span className="absolute -top-5 left-0 rounded bg-sky-500 px-1.5 font-mono text-[10px] leading-4 whitespace-nowrap text-white">{hoverBox.label}</span>
          </div>
        )}
        {selBox && (
          <div aria-hidden className="pointer-events-none absolute z-10 border-[1.5px] border-accent" style={selBox}>
            {['-left-1 -top-1', '-right-1 -top-1', '-left-1 -bottom-1', '-right-1 -bottom-1'].map((p) => (
              <span key={p} className={cn('absolute size-2 border border-accent bg-white', p)} />
            ))}
          </div>
        )}
        <AnimatePresence>
          {info && ws.selected && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="absolute bottom-3 left-3 z-20 w-64 overflow-hidden rounded-xl border border-line bg-elevated/95 text-xs shadow-2xl backdrop-blur"
            >
              <div className="flex items-center gap-2 border-b border-line px-3 py-2">
                <span className="font-mono text-[11px]" style={{ color: 'var(--tok-tag)' }}>
                  &lt;{info.tag}&gt;
                </span>
                <span className="truncate font-medium">{info.node}</span>
                <button onClick={() => ws.select(null)} aria-label="Clear selection" className="ml-auto text-subtle hover:text-fg">
                  <X className="size-3.5" />
                </button>
              </div>
              <dl className="space-y-1 px-3 py-2">
                <div className="flex justify-between">
                  <dt className="text-subtle">component</dt>
                  <dd className="font-mono" style={{ color: 'var(--tok-type)' }}>
                    {info.component}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-subtle">size</dt>
                  <dd className="font-mono">
                    {info.w} × {info.h}
                  </dd>
                </div>
                {info.styles.map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-3">
                    <dt className="text-subtle">{k}</dt>
                    <dd className="flex min-w-0 items-center gap-1.5 truncate font-mono text-[11px]">
                      {(k === 'color' || k === 'background') && <span className="size-3 shrink-0 rounded-sm border border-line" style={{ background: v }} />}
                      <span className="truncate">{v}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="border-t border-line p-2">
                <Button size="xs" variant="secondary" className="w-full" onClick={() => ws.jumpToNode(info.node)}>
                  <Code className="size-3" /> Open in code
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {ws.inspect && !ws.selected && (
          <p className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full border border-line bg-elevated/90 px-3 py-1 text-[11px] text-muted shadow backdrop-blur">
            Click any element to inspect it
          </p>
        )}
      </div>
    </div>
  )
}
