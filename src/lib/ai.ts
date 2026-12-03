/**
 * Screenshot generation uses the FastAPI backend; other input modes remain local demos.
 */
import { detectAccent, detectBrand, detectPreset, presetConfig, type PresetId } from './site/presets'
import type { GenOptions, SiteConfig } from './site/types'
import { generateScreenshotCode } from './backendApi'
import type { Detection } from './detect'
import { sleep } from './utils'

export type FigmaFrame = { id: string; name: string; size: string; preset: PresetId }

export type GenerationInput =
  | { kind: 'screenshot'; name: string; dataUrl: string; width?: number; height?: number; detections: Detection[] }
  | { kind: 'figma'; url: string; frame: FigmaFrame }
  | { kind: 'sketch'; dataUrl: string; shapes: number }
  | { kind: 'prompt'; text: string }

export const GENERATION_STAGES = [
  { id: 'analyze', label: 'Analyzing layout', ms: 950 },
  { id: 'detect', label: 'Detecting components', ms: 850 },
  { id: 'tokens', label: 'Extracting design tokens', ms: 700 },
  { id: 'code', label: 'Generating code', ms: 1200 },
  { id: 'optimize', label: 'Optimizing output', ms: 600 },
] as const

export class GenerationError extends Error {}

export type GenerationResult = {
  name: string
  config: SiteConfig
  label: string
  durationMs: number
  backend?: { html: string; files: Record<string, string> }
}

export function figmaUrlValid(url: string) {
  return /^https?:\/\/(www\.)?figma\.com\/(file|design|proto)\/[A-Za-z0-9]{6,}/.test(url.trim())
}

export async function fetchFigmaFrames(url: string, signal?: AbortSignal): Promise<FigmaFrame[]> {
  await sleep(1100, signal)
  if (!figmaUrlValid(url)) throw new GenerationError('That doesn’t look like a Figma file link.')
  if (/private|locked/i.test(url)) throw new GenerationError('This file is private. Set sharing to “Anyone with the link can view” and try again.')
  return [
    { id: '1:2', name: 'Landing — Desktop', size: '1440 × 3200', preset: 'aurora' },
    { id: '4:18', name: 'Dashboard — Overview', size: '1440 × 1024', preset: 'pulse' },
    { id: '9:41', name: 'Sign in', size: '1440 × 900', preset: 'keystone' },
    { id: '12:7', name: 'Pricing — Mobile', size: '390 × 2400', preset: 'ledger' },
  ]
}

function configFor(input: GenerationInput): { name: string; config: SiteConfig; label: string } {
  switch (input.kind) {
    case 'prompt': {
      const preset = detectPreset(input.text)
      const brand = detectBrand(input.text)
      const accent = detectAccent(input.text)
      const config = presetConfig(preset, { ...(brand ? { brand } : {}), ...(accent ? { accent } : {}) })
      return { name: `${config.brand} ${preset === 'pulse' ? 'dashboard' : preset === 'keystone' ? 'auth' : 'site'}`, config, label: 'Generated from prompt' }
    }
    case 'figma': {
      const config = presetConfig(input.frame.preset)
      return { name: `${config.brand} — ${input.frame.name}`, config, label: `Generated from Figma frame “${input.frame.name}”` }
    }
    case 'sketch': {
      const config = presetConfig('aurora', { brand: 'Sketchbook', logo: 'PenTool' })
      return { name: 'Sketch prototype', config, label: 'Generated from hand-drawn sketch' }
    }
    case 'screenshot': {
      const preset = detectPreset(input.name)
      const config = presetConfig(preset)
      const base = input.name.replace(/\.[a-z]+$/i, '')
      return { name: base.length > 2 ? base.replace(/[-_]+/g, ' ') : `${config.brand} screen`, config, label: `Generated from ${input.name}` }
    }
  }
}

export async function runGeneration(
  input: GenerationInput,
  options: GenOptions,
  { onProgress, signal }: { onProgress: (stage: number, pct: number) => void; signal?: AbortSignal },
): Promise<GenerationResult> {
  const started = performance.now()
  if (input.kind === 'screenshot') {
    let progress = 8
    onProgress(0, progress)
    const timer = setInterval(() => {
      progress = Math.min(90, progress + 2)
      onProgress(1, progress)
    }, 500)
    try {
      const backend = await generateScreenshotCode(input, input.detections, options, signal)
      onProgress(GENERATION_STAGES.length - 1, 100)
      return {
        ...configFor(input),
        durationMs: Math.round(performance.now() - started),
        backend: { html: backend.html, files: backend.files },
      }
    } finally {
      clearInterval(timer)
    }
  }

  const total = GENERATION_STAGES.reduce((s, st) => s + st.ms, 0)
  let elapsed = 0
  for (const [index, stage] of GENERATION_STAGES.entries()) {
    const steps = Math.ceil(stage.ms / 60)
    for (let k = 0; k < steps; k++) {
      await sleep(stage.ms / steps, signal)
      elapsed += stage.ms / steps
      onProgress(index, Math.min(99, Math.round((elapsed / total) * 100)))
    }
  }
  onProgress(GENERATION_STAGES.length - 1, 100)
  const result = configFor(input)
  return { ...result, durationMs: Math.round(performance.now() - started) }
}

/** Simulates token streaming for assistant replies. */
export async function streamText(text: string, onChunk: (partial: string) => void, signal?: AbortSignal) {
  const words = text.split(/(\s+)/)
  let out = ''
  for (const w of words) {
    out += w
    onChunk(out)
    if (/\S/.test(w)) await sleep(18 + Math.random() * 28, signal)
  }
}
