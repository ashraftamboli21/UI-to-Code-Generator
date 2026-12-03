export type Framework = 'react' | 'next' | 'vue' | 'angular' | 'html'
export type Styling = 'tailwind' | 'css' | 'scss' | 'styled'
export type Language = 'ts' | 'js'

export type GenOptions = {
  framework: Framework
  styling: Styling
  language: Language
  responsive: boolean
  components: boolean
}

export type Accent = 'violet' | 'blue' | 'emerald' | 'rose' | 'amber'
export type SiteLayout = 'landing' | 'dashboard' | 'auth'

export type Feature = { title: string; description: string; icon: string }
export type Plan = { name: string; price: string; blurb: string; features: string[]; featured: boolean }
export type Stat = { label: string; value: string; delta: string }
export type Row = { name: string; meta: string; amount: string; status: string }
export type NavItem = { label: string; icon: string; active: boolean }

export type SiteConfig = {
  layout: SiteLayout
  brand: string
  logo: string
  eyebrow: string
  headline: string
  subheadline: string
  primaryCta: string
  secondaryCta: string
  nav: string[]
  featuresTitle: string
  featuresSubtitle: string
  features: Feature[]
  pricingTitle: string
  pricingSubtitle: string
  pricePeriod: string
  plans: Plan[]
  navItems: NavItem[]
  stats: Stat[]
  rows: Row[]
  accent: Accent
  modern: boolean
  mobileNav: boolean
  animations: boolean
  a11y: boolean
  mobileOptimized: boolean
}

export const ACCENTS: Record<Accent, { hex: string; label: string }> = {
  violet: { hex: '#7c3aed', label: 'Violet' },
  blue: { hex: '#2563eb', label: 'Blue' },
  emerald: { hex: '#059669', label: 'Emerald' },
  rose: { hex: '#e11d48', label: 'Rose' },
  amber: { hex: '#d97706', label: 'Amber' },
}

export const FRAMEWORKS: { value: Framework; label: string }[] = [
  { value: 'react', label: 'React' },
  { value: 'next', label: 'Next.js' },
  { value: 'vue', label: 'Vue' },
  { value: 'angular', label: 'Angular' },
  { value: 'html', label: 'HTML' },
]

export const STYLINGS: { value: Styling; label: string }[] = [
  { value: 'tailwind', label: 'Tailwind CSS' },
  { value: 'css', label: 'CSS' },
  { value: 'scss', label: 'SCSS' },
  { value: 'styled', label: 'Styled Components' },
]

export const DEFAULT_OPTIONS: GenOptions = {
  framework: 'react',
  styling: 'tailwind',
  language: 'ts',
  responsive: true,
  components: true,
}

export function frameworkLabel(f: Framework) {
  return FRAMEWORKS.find((x) => x.value === f)?.label ?? f
}

export function stylingLabel(s: Styling) {
  return STYLINGS.find((x) => x.value === s)?.label ?? s
}

/** Why an option combination is unavailable, or null when it is valid. */
export function optionConstraint(o: GenOptions, key: 'styled' | 'js'): string | null {
  if (key === 'styled' && !(o.framework === 'react' || o.framework === 'next'))
    return 'Styled Components is available for React and Next.js'
  if (key === 'js' && o.framework === 'angular') return 'Angular projects are always TypeScript'
  if (key === 'js' && o.framework === 'html') return 'HTML output uses plain JavaScript'
  return null
}

export function normalizeOptions(o: GenOptions): GenOptions {
  const next = { ...o }
  if (next.styling === 'styled' && next.framework !== 'react' && next.framework !== 'next') next.styling = 'css'
  if (next.framework === 'angular') next.language = 'ts'
  if (next.framework === 'html') next.language = 'js'
  return next
}
