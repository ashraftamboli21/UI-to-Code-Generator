/**
 * UI element detection via the FastAPI YOLO backend, with optional local fallback when VITE_USE_MOCK_DETECTION=true.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { detectImageElements } from './backendApi'
import { sleep, uid } from './utils'

export const ELEMENT_CLASSES = [
  { value: 'navbar', label: 'Navbar', color: '#8b5cf6' },
  { value: 'sidebar', label: 'Sidebar', color: '#6366f1' },
  { value: 'heading', label: 'Heading', color: '#ec4899' },
  { value: 'text', label: 'Text', color: '#f59e0b' },
  { value: 'button', label: 'Button', color: '#10b981' },
  { value: 'input', label: 'Input', color: '#06b6d4' },
  { value: 'link', label: 'Link', color: '#3b82f6' },
  { value: 'card', label: 'Card', color: '#f97316' },
  { value: 'image', label: 'Image', color: '#84cc16' },
  { value: 'icon', label: 'Icon', color: '#14b8a6' },
  { value: 'table', label: 'Table', color: '#a855f7' },
  { value: 'badge', label: 'Badge', color: '#e11d48' },
] as const

export type ElementClass = (typeof ELEMENT_CLASSES)[number]['value']
export type Detection = { id: string; label: ElementClass; x: number; y: number; w: number; h: number; confidence?: number; text?: string; source: 'yolo' | 'manual' }
export type DetectImage = { dataUrl: string; name: string; width?: number; height?: number }

export const classColor = (c: ElementClass) => ELEMENT_CLASSES.find((e) => e.value === c)?.color ?? '#8b5cf6'
export const classLabel = (c: ElementClass) => ELEMENT_CLASSES.find((e) => e.value === c)?.label ?? c

// Pixel boxes on the 1440×900 samples: [label, x, y, w, h, confidence]
type Raw = [ElementClass, number, number, number, number, number]
const SAMPLE_BOXES: Record<string, Raw[]> = {
  'saas-landing.png': [
    ['navbar', 0, 0, 1440, 77, 0.94],
    ['icon', 92, 22, 152, 32, 0.81],
    ['link', 550, 24, 390, 30, 0.72],
    ['button', 1200, 20, 144, 38, 0.92],
    ['badge', 610, 170, 220, 30, 0.67],
    ['heading', 300, 230, 840, 150, 0.95],
    ['text', 420, 408, 600, 30, 0.88],
    ['button', 560, 480, 170, 50, 0.93],
    // missed: "Book a demo" button
    ['card', 96, 620, 400, 220, 0.9],
    ['card', 520, 620, 400, 220, 0.86],
    // missed: third feature card
  ],
  'analytics-dashboard.png': [
    ['sidebar', 0, 0, 261, 900, 0.93],
    ['icon', 24, 26, 130, 34, 0.7],
    ['link', 20, 100, 220, 40, 0.84],
    ['heading', 296, 44, 380, 66, 0.9],
    ['button', 1240, 46, 140, 42, 0.95],
    ['card', 300, 140, 255, 130, 0.91],
    ['card', 575, 140, 255, 130, 0.89],
    ['card', 850, 140, 255, 130, 0.83],
    // missed: fourth stat card
    ['table', 300, 300, 1080, 560, 0.87],
  ],
  'signin-screen.png': [
    ['card', 540, 170, 360, 560, 0.96],
    ['icon', 572, 204, 46, 46, 0.78],
    ['heading', 568, 270, 320, 66, 0.91],
    ['input', 572, 390, 296, 44, 0.94],
    ['input', 572, 478, 296, 44, 0.9],
    ['button', 572, 548, 296, 44, 0.95],
    // missed: "Create an account" link
  ],
}

export async function detectElements(img: DetectImage, signal?: AbortSignal): Promise<Detection[]> {
  if (import.meta.env.VITE_USE_MOCK_DETECTION !== 'true') return detectImageElements(img, signal)

  await sleep(900, signal)
  const sample = SAMPLE_BOXES[img.name]
  if (sample) {
    return sample.map(([label, x, y, w, h, confidence]) => ({ id: uid('det'), label, x: x / 1440, y: y / 900, w: w / 1440, h: h / 900, confidence, source: 'yolo' }))
  }
  return heuristicDetect(img.dataUrl)
}

/** Rough stand-in for a model: finds connected non-background regions on a downscaled copy. */
async function heuristicDetect(dataUrl: string): Promise<Detection[]> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image()
    i.onload = () => resolve(i)
    i.onerror = () => reject(new Error('Could not read the image for detection.'))
    i.src = dataUrl
  })
  const W = 200
  const H = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * W)) || 125
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []
  ctx.drawImage(img, 0, 0, W, H)
  const px = ctx.getImageData(0, 0, W, H).data

  // Background = most frequent quantized color.
  const counts = new Map<number, number>()
  for (let i = 0; i < px.length; i += 4) {
    const k = ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4)
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  const bgKey = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]
  const bg = [((bgKey >> 8) & 15) * 16 + 8, ((bgKey >> 4) & 15) * 16 + 8, (bgKey & 15) * 16 + 8]

  const mask = new Uint8Array(W * H)
  for (let p = 0; p < W * H; p++) {
    const i = p * 4
    const d = Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2])
    mask[p] = d > 48 ? 1 : 0
  }
  // Dilate horizontally so words merge into lines.
  const dil = new Uint8Array(W * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!mask[y * W + x]) continue
      for (let dx = -2; dx <= 2; dx++) {
        const nx = x + dx
        if (nx >= 0 && nx < W) dil[y * W + nx] = 1
      }
    }

  const seen = new Uint8Array(W * H)
  const boxes: { x0: number; y0: number; x1: number; y1: number; n: number }[] = []
  const stack: number[] = []
  for (let s = 0; s < W * H; s++) {
    if (!dil[s] || seen[s]) continue
    let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0
    stack.push(s)
    seen[s] = 1
    while (stack.length) {
      const p = stack.pop()!
      const x = p % W
      const y = (p / W) | 0
      n++
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
      for (const q of [p - 1, p + 1, p - W, p + W]) {
        if (q < 0 || q >= W * H || seen[q] || !dil[q]) continue
        if ((q === p - 1 && x === 0) || (q === p + 1 && x === W - 1)) continue
        seen[q] = 1
        stack.push(q)
      }
    }
    if (n >= 12 && (x1 - x0) * (y1 - y0) < W * H * 0.85) boxes.push({ x0, y0, x1: x1 + 1, y1: y1 + 1, n })
  }

  return boxes
    .sort((a, b) => b.n - a.n)
    .slice(0, 30)
    .map((b) => {
      const w = (b.x1 - b.x0) / W
      const h = (b.y1 - b.y0) / H
      const ratio = (b.x1 - b.x0) / Math.max(1, b.y1 - b.y0)
      const label: ElementClass =
        b.y0 / H < 0.06 && w > 0.6 ? 'navbar' : w * h > 0.08 ? 'card' : ratio > 3.5 && h < 0.05 ? 'text' : ratio < 1.4 && w < 0.06 ? 'icon' : ratio > 1.8 && h < 0.09 ? 'button' : 'image'
      return { id: uid('det'), label, x: b.x0 / W, y: b.y0 / H, w, h, confidence: 0.45 + Math.min(0.45, b.n / 2000), source: 'yolo' as const }
    })
}

/** Runs detection whenever the image changes. */
export function useDetections(img: DetectImage | null) {
  const [state, setState] = useState<{ status: 'idle' | 'running' | 'ready' | 'error'; yolo: Detection[]; items: Detection[]; error?: string }>({ status: 'idle', yolo: [], items: [] })
  const ac = useRef<AbortController | null>(null)
  const key = img?.dataUrl ?? null

  const run = useCallback(async () => {
    ac.current?.abort()
    if (!img) {
      setState({ status: 'idle', yolo: [], items: [] })
      return
    }
    const c = new AbortController()
    ac.current = c
    setState({ status: 'running', yolo: [], items: [] })
    try {
      const yolo = await detectElements(img, c.signal)
      setState({ status: 'ready', yolo, items: yolo })
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
      setState({ status: 'error', yolo: [], items: [], error: (e as Error).message })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    void run()
    return () => ac.current?.abort()
  }, [run])

  const setItems = useCallback((items: Detection[]) => setState((s) => ({ ...s, items })), [])
  return { ...state, setItems, rerun: run }
}
