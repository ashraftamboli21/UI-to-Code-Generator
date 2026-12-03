import type { PresetId } from '@/lib/site/presets'
import type { Accent, Framework, SiteConfig, Styling } from '@/lib/site/types'

export type TemplateCategory = 'landing' | 'dashboard' | 'auth' | 'ecommerce' | 'portfolio' | 'saas' | 'mobile' | 'components'

export const CATEGORIES: { value: TemplateCategory; label: string }[] = [
  { value: 'landing', label: 'Landing Pages' },
  { value: 'dashboard', label: 'Dashboards' },
  { value: 'auth', label: 'Authentication' },
  { value: 'ecommerce', label: 'E-commerce' },
  { value: 'portfolio', label: 'Portfolios' },
  { value: 'saas', label: 'SaaS' },
  { value: 'mobile', label: 'Mobile UI' },
  { value: 'components', label: 'Components' },
]

export type Template = {
  id: string
  name: string
  category: TemplateCategory
  description: string
  framework: Framework
  styling: Styling
  preset: PresetId
  accent: Accent
  uses: number
  isNew?: boolean
  overrides?: Partial<SiteConfig>
}

export const TEMPLATES: Template[] = [
  { id: 't_nimbus', name: 'Nimbus Launch', category: 'landing', description: 'High-converting product launch page with social proof and pricing.', framework: 'react', styling: 'tailwind', preset: 'aurora', accent: 'violet', uses: 12840 },
  { id: 't_halo', name: 'Halo Waitlist', category: 'landing', description: 'Minimal pre-launch page with email capture and feature teasers.', framework: 'next', styling: 'tailwind', preset: 'aurora', accent: 'blue', uses: 6210, isNew: true, overrides: { modern: true } },
  { id: 't_pulse', name: 'Pulse Analytics', category: 'dashboard', description: 'KPI cards, revenue table, and a collapsible sidebar.', framework: 'next', styling: 'tailwind', preset: 'pulse', accent: 'blue', uses: 15320 },
  { id: 't_orbit', name: 'Orbit Admin', category: 'dashboard', description: 'Operations console with stats overview and activity feed.', framework: 'react', styling: 'css', preset: 'pulse', accent: 'emerald', uses: 4380 },
  { id: 't_keystone', name: 'Keystone Sign-in', category: 'auth', description: 'Clean email and password sign-in with validation states.', framework: 'react', styling: 'tailwind', preset: 'keystone', accent: 'blue', uses: 9870 },
  { id: 't_gate', name: 'Gatekeeper', category: 'auth', description: 'Soft-gradient auth card for onboarding flows.', framework: 'vue', styling: 'tailwind', preset: 'keystone', accent: 'violet', uses: 3120, isNew: true, overrides: { modern: true, headline: 'Create your account', primaryCta: 'Continue', secondaryCta: 'Sign in instead' } },
  { id: 't_roastery', name: 'Roastery Shop', category: 'ecommerce', description: 'Subscription storefront with product highlights and plans.', framework: 'next', styling: 'tailwind', preset: 'roastery', accent: 'amber', uses: 7450 },
  { id: 't_atelier', name: 'Atelier Storefront', category: 'ecommerce', description: 'Boutique fashion store with editorial hero and collections.', framework: 'react', styling: 'styled', preset: 'roastery', accent: 'rose', uses: 2980, overrides: { brand: 'Atelier', logo: 'Gift', headline: 'Considered pieces for everyday wear' } },
  { id: 't_studio', name: 'Studio Nine', category: 'portfolio', description: 'Agency portfolio with services, case studies, and engagement tiers.', framework: 'html', styling: 'tailwind', preset: 'studio', accent: 'rose', uses: 5640 },
  { id: 't_folio', name: 'Folio Minimal', category: 'portfolio', description: 'Typographic single-page portfolio for independent designers.', framework: 'vue', styling: 'scss', preset: 'studio', accent: 'violet', uses: 2210, overrides: { brand: 'Folio', headline: 'Independent designer crafting calm interfaces' } },
  { id: 't_ledgerly', name: 'Ledgerly Finance', category: 'saas', description: 'Fintech SaaS landing with feature grid and tiered pricing.', framework: 'react', styling: 'tailwind', preset: 'ledger', accent: 'emerald', uses: 8930 },
  { id: 't_relay', name: 'Relay CRM', category: 'saas', description: 'B2B CRM marketing site with integrations and plans.', framework: 'angular', styling: 'scss', preset: 'aurora', accent: 'blue', uses: 3470, overrides: { brand: 'Relay', logo: 'Repeat', headline: 'The CRM your sales team will actually use' } },
  { id: 't_pocket', name: 'Pocket Fitness', category: 'mobile', description: 'Mobile-first app landing with stacked CTAs and thumb-friendly nav.', framework: 'react', styling: 'tailwind', preset: 'aurora', accent: 'emerald', uses: 4120, isNew: true, overrides: { brand: 'Pocket', logo: 'Activity', headline: 'Workouts that fit in your pocket', mobileNav: true, mobileOptimized: true } },
  { id: 't_tidy', name: 'Tidy Tasks', category: 'mobile', description: 'Productivity app promo screens optimized for small viewports.', framework: 'vue', styling: 'tailwind', preset: 'aurora', accent: 'violet', uses: 1980, overrides: { brand: 'Tidy', logo: 'Check', headline: 'Your day, beautifully organized', mobileNav: true, mobileOptimized: true } },
  { id: 't_features', name: 'Feature Grids', category: 'components', description: 'Icon feature grid with responsive columns.', framework: 'next', styling: 'css', preset: 'ledger', accent: 'blue', uses: 6730 },
]

export function templateById(id: string) {
  return TEMPLATES.find((t) => t.id === id)
}

export function categoryLabel(c: TemplateCategory) {
  return CATEGORIES.find((x) => x.value === c)?.label ?? c
}
