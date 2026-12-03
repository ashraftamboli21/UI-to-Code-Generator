import { twMerge } from 'tailwind-merge'
import type { Accent } from './types'

/**
 * The spec uses container-query variants so the in-app preview responds to the
 * device frame width. Exported code maps them to the equivalent viewport breakpoints.
 */
const CONTAINER_TO_VIEWPORT: Record<string, string> = { '@2xl:': 'sm:', '@3xl:': 'md:', '@5xl:': 'lg:' }
const VARIANT_ORDER = ['', '@2xl:', '@3xl:', '@5xl:']

/** Removes breakpoint variants, letting the widest layout win (non-responsive output). */
export function promoteResponsive(tw: string) {
  const classes = tw.split(/\s+/).filter(Boolean)
  const ordered = VARIANT_ORDER.flatMap((variant) =>
    classes
      .filter((cls) => (variant ? cls.startsWith(variant) : !cls.startsWith('@')))
      .map((cls) => (variant ? cls.slice(variant.length) : cls)),
  )
  return twMerge(ordered.join(' '))
}

export function exportTw(tw: string, responsive: boolean, accent: Accent) {
  let out = responsive ? tw : promoteResponsive(tw)
  if (responsive) {
    for (const [from, to] of Object.entries(CONTAINER_TO_VIEWPORT)) out = out.split(from).join(to)
  }
  return out
    .replace(/\b(bg|text|border|ring|shadow|from|to|via|outline)-site\b/g, `$1-${accent}-600`)
    .trim()
}

// ---------------------------------------------------------------------------
// Utility → CSS declarations
// ---------------------------------------------------------------------------

export type Decl = [string, string]
export type Bucket = 'base' | 'hover' | 'focus' | 'focusVisible' | 'sm' | 'md' | 'lg'
export type CssBlock = Record<Bucket, Decl[]>
export type ColorMode = 'css' | 'scss'

const PALETTE: Record<string, string> = {
  white: '#ffffff',
  black: '#000000',
  'zinc-50': '#fafafa',
  'zinc-100': '#f4f4f5',
  'zinc-200': '#e4e4e7',
  'zinc-300': '#d4d4d8',
  'zinc-400': '#a1a1aa',
  'zinc-500': '#71717a',
  'zinc-600': '#52525b',
  'zinc-700': '#3f3f46',
  'zinc-800': '#27272a',
  'zinc-900': '#18181b',
  'zinc-950': '#09090b',
  'emerald-600': '#059669',
}

const TEXT_SIZES: Record<string, [string, string]> = {
  xs: ['0.75rem', '1rem'],
  sm: ['0.875rem', '1.25rem'],
  base: ['1rem', '1.5rem'],
  lg: ['1.125rem', '1.75rem'],
  xl: ['1.25rem', '1.75rem'],
  '2xl': ['1.5rem', '2rem'],
  '3xl': ['1.875rem', '2.25rem'],
  '4xl': ['2.25rem', '2.5rem'],
  '5xl': ['3rem', '1.1'],
  '6xl': ['3.75rem', '1.05'],
}

const MAX_W: Record<string, string> = { sm: '24rem', md: '28rem', xl: '36rem', '2xl': '42rem', '3xl': '48rem', '6xl': '72rem' }
const RADIUS: Record<string, string> = { md: '0.375rem', lg: '0.5rem', xl: '0.75rem', '2xl': '1rem', '3xl': '1.5rem', full: '9999px' }
const SHADOW: Record<string, string> = {
  sm: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  xl: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
}
const WEIGHT: Record<string, string> = { normal: '400', medium: '500', semibold: '600', bold: '700' }
const LEADING: Record<string, string> = { tight: '1.25', snug: '1.375', '6': '1.5rem', '7': '1.75rem', '8': '2rem' }
const ALIGN: Record<string, string> = { center: 'center', start: 'flex-start', end: 'flex-end', baseline: 'baseline' }
const JUSTIFY: Record<string, string> = { between: 'space-between', center: 'center', start: 'flex-start', end: 'flex-end' }

function space(v: string) {
  if (v === 'px') return '1px'
  const n = Number(v)
  return Number.isFinite(n) ? `${+(n * 0.25).toFixed(4)}rem` : null
}

function hexToRgba(hex: string, alpha: number) {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  return `rgb(${r} ${g} ${b} / ${alpha})`
}

export function colorValue(token: string, mode: ColorMode): string | null {
  const [base, alphaRaw] = token.split('/')
  const alpha = alphaRaw ? Number(alphaRaw) / 100 : null
  if (base === 'transparent') return 'transparent'
  if (base === 'site') {
    if (alpha === null) return mode === 'scss' ? '$accent' : 'var(--accent)'
    return mode === 'scss'
      ? `rgba($accent, ${alpha})`
      : `color-mix(in srgb, var(--accent) ${Math.round(alpha * 100)}%, transparent)`
  }
  const hex = PALETTE[base]
  if (!hex) return null
  return alpha === null ? hex : hexToRgba(hex, alpha)
}

type Extra = { ringWidth?: string; ringColor?: string; gradDir?: string; from?: string; to?: string; shadow?: string }

function utility(u: string, mode: ColorMode, extra: Extra): Decl[] | null {
  const simple: Record<string, Decl[]> = {
    flex: [['display', 'flex']],
    'inline-flex': [['display', 'inline-flex']],
    grid: [['display', 'grid']],
    block: [['display', 'block']],
    'inline-block': [['display', 'inline-block']],
    hidden: [['display', 'none']],
    'flex-col': [['flex-direction', 'column']],
    'flex-row': [['flex-direction', 'row']],
    'flex-wrap': [['flex-wrap', 'wrap']],
    'flex-1': [['flex', '1 1 0%']],
    'shrink-0': [['flex-shrink', '0']],
    'mx-auto': [['margin-inline', 'auto']],
    'w-full': [['width', '100%']],
    'w-auto': [['width', 'auto']],
    'min-h-screen': [['min-height', '100vh']],
    'min-w-0': [['min-width', '0']],
    'text-center': [['text-align', 'center']],
    'text-left': [['text-align', 'left']],
    'text-balance': [['text-wrap', 'balance']],
    'font-sans': [['font-family', "Inter, ui-sans-serif, system-ui, sans-serif"]],
    'tracking-tight': [['letter-spacing', '-0.025em']],
    'tabular-nums': [['font-variant-numeric', 'tabular-nums']],
    antialiased: [['-webkit-font-smoothing', 'antialiased']],
    border: [['border', `1px solid`]],
    'border-2': [['border', `2px solid`]],
    'border-t': [['border-top', '1px solid']],
    'border-b': [['border-bottom', '1px solid']],
    'border-r': [['border-right', '1px solid']],
    'border-l': [['border-left', '1px solid']],
    'outline-none': [['outline', 'none']],
    transition: [['transition', 'all 150ms cubic-bezier(0.4, 0, 0.2, 1)']],
    'transition-colors': [['transition', 'color 150ms, background-color 150ms, border-color 150ms']],
    sticky: [['position', 'sticky']],
    relative: [['position', 'relative']],
    'overflow-hidden': [['overflow', 'hidden']],
    'backdrop-blur-md': [['backdrop-filter', 'blur(12px)']],
    'bg-clip-text': [['-webkit-background-clip', 'text'], ['background-clip', 'text']],
    'animate-fade-up': [['animation', 'fade-up 0.6s ease-out both']],
  }
  if (simple[u]) return simple[u]

  let m: RegExpMatchArray | null
  if ((m = u.match(/^(-?)translate-y-(.+)$/))) {
    const v = space(m[2])
    return v ? [['transform', `translateY(${m[1]}${v})`]] : null
  }
  if ((m = u.match(/^(gap|gap-x|gap-y)-(.+)$/))) {
    const v = space(m[2])
    const prop = m[1] === 'gap' ? 'gap' : m[1] === 'gap-x' ? 'column-gap' : 'row-gap'
    return v ? [[prop, v]] : null
  }
  if ((m = u.match(/^grid-cols-(\d+)$/))) return [['grid-template-columns', `repeat(${m[1]}, minmax(0, 1fr))`]]
  if ((m = u.match(/^(p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr)-(.+)$/))) {
    const v = space(m[2])
    if (!v) return null
    const kind = m[1][0] === 'p' ? 'padding' : 'margin'
    const axis = m[1].slice(1)
    const map: Record<string, string> = { '': kind, x: `${kind}-inline`, y: `${kind}-block`, t: `${kind}-top`, b: `${kind}-bottom`, l: `${kind}-left`, r: `${kind}-right` }
    return [[map[axis], v]]
  }
  if ((m = u.match(/^size-(.+)$/))) {
    const v = space(m[1])
    return v ? [['width', v], ['height', v]] : null
  }
  if ((m = u.match(/^(w|h)-(.+)$/))) {
    const v = space(m[2])
    return v ? [[m[1] === 'w' ? 'width' : 'height', v]] : null
  }
  if ((m = u.match(/^max-w-(.+)$/))) return MAX_W[m[1]] ? [['max-width', MAX_W[m[1]]]] : null
  if ((m = u.match(/^top-(.+)$/))) return [['top', space(m[1]) ?? '0']]
  if ((m = u.match(/^z-(\d+)$/))) return [['z-index', m[1]]]
  if ((m = u.match(/^items-(.+)$/))) return ALIGN[m[1]] ? [['align-items', ALIGN[m[1]]]] : null
  if ((m = u.match(/^justify-(.+)$/))) return JUSTIFY[m[1]] ? [['justify-content', JUSTIFY[m[1]]]] : null
  if ((m = u.match(/^font-(.+)$/))) return WEIGHT[m[1]] ? [['font-weight', WEIGHT[m[1]]]] : null
  if ((m = u.match(/^leading-(.+)$/))) return LEADING[m[1]] ? [['line-height', LEADING[m[1]]]] : null
  if ((m = u.match(/^rounded(?:-(.+))?$/))) return [['border-radius', RADIUS[m[1] ?? 'md'] ?? '0.25rem']]
  if ((m = u.match(/^opacity-(\d+)$/))) return [['opacity', String(Number(m[1]) / 100)]]
  if ((m = u.match(/^duration-(\d+)$/))) return [['transition-duration', `${m[1]}ms`]]
  if ((m = u.match(/^text-(.+)$/))) {
    const size = TEXT_SIZES[m[1]]
    if (size) return [['font-size', size[0]], ['line-height', size[1]]]
    const c = colorValue(m[1], mode)
    return c ? [['color', c]] : null
  }
  if ((m = u.match(/^bg-linear-to-([a-z]+)$/))) {
    extra.gradDir = { b: 'to bottom', r: 'to right', br: 'to bottom right' }[m[1]] ?? 'to bottom'
    return []
  }
  if ((m = u.match(/^from-(.+)$/))) {
    extra.from = colorValue(m[1], mode) ?? undefined
    return []
  }
  if ((m = u.match(/^to-(.+)$/))) {
    extra.to = colorValue(m[1], mode) ?? undefined
    return []
  }
  if ((m = u.match(/^bg-(.+)$/))) {
    const c = colorValue(m[1], mode)
    return c ? [['background-color', c]] : null
  }
  if ((m = u.match(/^border-(.+)$/))) {
    const c = colorValue(m[1], mode)
    return c ? [['border-color', c]] : null
  }
  if ((m = u.match(/^shadow(?:-(.+))?$/))) {
    const key = m[1] ?? 'sm'
    if (SHADOW[key]) extra.shadow = SHADOW[key]
    return []
  }
  if ((m = u.match(/^ring(?:-(.+))?$/))) {
    const v = m[1] ?? '1'
    if (/^\d+$/.test(v)) extra.ringWidth = v
    else if (!v.startsWith('offset')) extra.ringColor = colorValue(v, mode) ?? undefined
    return []
  }
  return null
}

const BUCKET_FOR_VARIANT: Record<string, Bucket> = {
  hover: 'hover',
  focus: 'focus',
  'focus-visible': 'focusVisible',
  '@2xl': 'sm',
  '@3xl': 'md',
  '@5xl': 'lg',
  'motion-safe': 'base',
}

export function emptyBlock(): CssBlock {
  return { base: [], hover: [], focus: [], focusVisible: [], sm: [], md: [], lg: [] }
}

export function twToCss(tw: string, mode: ColorMode): CssBlock {
  const block = emptyBlock()
  const extras: Partial<Record<Bucket, Extra>> = {}
  for (const cls of tw.split(/\s+/).filter(Boolean)) {
    const parts = cls.split(':')
    const util = parts.pop()!
    const bucket = parts.length ? BUCKET_FOR_VARIANT[parts[0]] : 'base'
    if (!bucket) continue
    const extra = (extras[bucket] ??= {})
    const decls = utility(util, mode, extra)
    if (decls) block[bucket].push(...decls)
  }
  for (const [bucket, extra] of Object.entries(extras) as [Bucket, Extra][]) {
    const shadows = [extra.shadow, extra.ringWidth && `0 0 0 ${extra.ringWidth}px ${extra.ringColor ?? 'currentColor'}`].filter(Boolean)
    if (shadows.length) block[bucket].push(['box-shadow', shadows.join(', ')])
    if (extra.gradDir) block[bucket].push(['background-image', `linear-gradient(${extra.gradDir}, ${extra.from ?? 'transparent'}, ${extra.to ?? 'transparent'})`])
  }
  // Later declarations of the same property win, matching utility precedence.
  for (const key of Object.keys(block) as Bucket[]) {
    const seen = new Map<string, string>()
    for (const [p, v] of block[key]) {
      seen.delete(p)
      seen.set(p, v)
    }
    block[key] = [...seen.entries()]
  }
  return block
}

export const BREAKPOINTS: Record<'sm' | 'md' | 'lg', string> = { sm: '640px', md: '768px', lg: '1024px' }
