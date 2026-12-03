import type { Accent, SiteConfig } from './types'

export type PresetId = 'aurora' | 'ledger' | 'roastery' | 'studio' | 'pulse' | 'keystone'

const flags = {
  modern: false,
  mobileNav: false,
  animations: false,
  a11y: false,
  mobileOptimized: false,
}

const sharedDashboard = {
  navItems: [
    { label: 'Overview', icon: 'LayoutDashboard', active: true },
    { label: 'Analytics', icon: 'ChartColumn', active: false },
    { label: 'Customers', icon: 'Users', active: false },
    { label: 'Billing', icon: 'CreditCard', active: false },
    { label: 'Settings', icon: 'Settings', active: false },
  ],
  stats: [
    { label: 'Revenue', value: '$48,290', delta: '+12.4% vs last month' },
    { label: 'Active users', value: '8,412', delta: '+5.1% vs last month' },
    { label: 'Conversion', value: '3.82%', delta: '+0.6 pts' },
    { label: 'Avg. order', value: '$94.10', delta: '+2.3%' },
  ],
  rows: [
    { name: 'Northwind Traders', meta: 'Invoice #1042 · Today', amount: '$2,400.00', status: 'Paid' },
    { name: 'Globex Corporation', meta: 'Invoice #1041 · Yesterday', amount: '$1,180.50', status: 'Pending' },
    { name: 'Initech', meta: 'Invoice #1040 · Mar 12', amount: '$860.00', status: 'Paid' },
    { name: 'Umbrella Health', meta: 'Invoice #1039 · Mar 11', amount: '$3,215.00', status: 'Overdue' },
  ],
}

const defaultPlans = [
  {
    name: 'Starter',
    price: '$0',
    blurb: 'For individuals getting started.',
    features: ['Up to 3 projects', '7-day history', 'Community support'],
    featured: false,
  },
  {
    name: 'Growth',
    price: '$49',
    blurb: 'For teams that ship every week.',
    features: ['Unlimited projects', '12-month history', 'Priority support'],
    featured: true,
  },
  {
    name: 'Scale',
    price: '$129',
    blurb: 'For organizations with advanced needs.',
    features: ['SSO & audit logs', 'Unlimited history', 'Dedicated manager'],
    featured: false,
  },
]

export const PRESETS: Record<PresetId, SiteConfig> = {
  aurora: {
    layout: 'landing',
    brand: 'Aurora',
    logo: 'Hexagon',
    eyebrow: 'Aurora 2.0 is now live',
    headline: 'Product analytics your whole team understands',
    subheadline:
      'Aurora turns raw events into clear, shareable dashboards in minutes — no SQL and no data-team bottleneck.',
    primaryCta: 'Start free trial',
    secondaryCta: 'Book a demo',
    nav: ['Product', 'Solutions', 'Pricing', 'Customers'],
    featuresTitle: 'Everything you need to move faster',
    featuresSubtitle: 'Built for product teams who want answers today, not next sprint.',
    features: [
      { title: 'Instant insights', description: 'Auto-generated reports surface the metrics that matter the moment data lands.', icon: 'Zap' },
      { title: 'Shared workspaces', description: 'Comment, annotate, and align on the same numbers across every team.', icon: 'Users' },
      { title: 'Enterprise security', description: 'SOC 2 Type II, SSO, and granular permissions out of the box.', icon: 'ShieldCheck' },
    ],
    pricingTitle: 'Simple, transparent pricing',
    pricingSubtitle: 'Start free and scale as your team grows.',
    pricePeriod: '/month',
    plans: defaultPlans,
    ...sharedDashboard,
    accent: 'violet',
    ...flags,
  },
  ledger: {
    layout: 'landing',
    brand: 'Ledgerly',
    logo: 'Wallet',
    eyebrow: 'Close your books 4× faster',
    headline: 'Finance operations, finally on autopilot',
    subheadline:
      'Reconcile accounts, chase invoices, and forecast cash flow from a single workspace built for modern finance teams.',
    primaryCta: 'Get started',
    secondaryCta: 'See how it works',
    nav: ['Platform', 'Integrations', 'Pricing', 'Security'],
    featuresTitle: 'Your finance stack, unified',
    featuresSubtitle: 'Replace spreadsheets and manual exports with real-time, audit-ready numbers.',
    features: [
      { title: 'Auto-reconciliation', description: 'Match transactions across 12,000+ banks with 99.7% accuracy.', icon: 'Repeat' },
      { title: 'Smart invoicing', description: 'Send, track, and remind automatically — get paid in days, not weeks.', icon: 'Receipt' },
      { title: 'Cash forecasting', description: 'Scenario models that update live as your ledger changes.', icon: 'ChartLine' },
    ],
    pricingTitle: 'Plans that scale with your books',
    pricingSubtitle: 'Transparent pricing with no per-transaction fees.',
    pricePeriod: '/month',
    plans: [
      { name: 'Essentials', price: '$29', blurb: 'For founders doing their own books.', features: ['1 entity', 'Bank sync', 'Monthly reports'], featured: false },
      { name: 'Business', price: '$99', blurb: 'For growing finance teams.', features: ['5 entities', 'Approval flows', 'Live forecasting'], featured: true },
      { name: 'Enterprise', price: '$349', blurb: 'For multi-entity organizations.', features: ['Unlimited entities', 'Custom roles', 'Audit trail export'], featured: false },
    ],
    ...sharedDashboard,
    accent: 'emerald',
    ...flags,
  },
  roastery: {
    layout: 'landing',
    brand: 'Roastery',
    logo: 'Coffee',
    eyebrow: 'Spring harvest just landed',
    headline: 'Small-batch coffee, delivered at peak freshness',
    subheadline: 'Specialty beans roasted to order and shipped within 48 hours. Pause, swap, or skip whenever you like.',
    primaryCta: 'Shop subscriptions',
    secondaryCta: 'Take the taste quiz',
    nav: ['Shop', 'Subscriptions', 'Origins', 'Journal'],
    featuresTitle: 'Why coffee lovers switch to Roastery',
    featuresSubtitle: 'Traceable sourcing, obsessive roasting, and delivery that fits your routine.',
    features: [
      { title: 'Direct trade', description: 'We pay farmers 2× fair-trade minimums and publish every price.', icon: 'Leaf' },
      { title: 'Roasted to order', description: 'Your beans are roasted the day they ship — never sitting on a shelf.', icon: 'Flame' },
      { title: 'Free delivery', description: 'Carbon-neutral shipping on every subscription order.', icon: 'Truck' },
    ],
    pricingTitle: 'Pick your ritual',
    pricingSubtitle: 'Flexible subscriptions. Cancel anytime.',
    pricePeriod: '/month',
    plans: [
      { name: 'Explorer', price: '$18', blurb: 'One rotating single origin.', features: ['250g bag', 'Tasting notes card', 'Skip anytime'], featured: false },
      { name: 'Daily', price: '$32', blurb: 'For the every-morning brewer.', features: ['2 × 250g bags', 'Choose roast level', 'Free grinder after 6 months'], featured: true },
      { name: 'Office', price: '$89', blurb: 'Keep the whole team caffeinated.', features: ['2kg of beans', 'Team favorites poll', 'Priority delivery'], featured: false },
    ],
    ...sharedDashboard,
    accent: 'amber',
    ...flags,
  },
  studio: {
    layout: 'landing',
    brand: 'Studio Nine',
    logo: 'Aperture',
    eyebrow: 'Booking projects for Q3',
    headline: 'Brand and product design for ambitious teams',
    subheadline: 'We partner with founders to craft identities, interfaces, and launch campaigns that people remember.',
    primaryCta: 'Start a project',
    secondaryCta: 'View our work',
    nav: ['Work', 'Services', 'Studio', 'Contact'],
    featuresTitle: 'What we do best',
    featuresSubtitle: 'Senior designers, end-to-end — from first sketch to shipped product.',
    features: [
      { title: 'Brand identity', description: 'Naming, logo systems, and guidelines built to scale.', icon: 'Palette' },
      { title: 'Product design', description: 'Research-led interfaces for web and mobile products.', icon: 'PenTool' },
      { title: 'Launch campaigns', description: 'Websites and motion that turn attention into growth.', icon: 'Rocket' },
    ],
    pricingTitle: 'Ways to work together',
    pricingSubtitle: 'Fixed-scope engagements with clear deliverables.',
    pricePeriod: '/project',
    plans: [
      { name: 'Sprint', price: '$8k', blurb: 'Two weeks, one focused problem.', features: ['Discovery workshop', 'High-fidelity concepts', 'Handoff files'], featured: false },
      { name: 'Launch', price: '$24k', blurb: 'Brand + website, ready to ship.', features: ['Identity system', 'Marketing site', 'Launch assets'], featured: true },
      { name: 'Partner', price: '$18k', blurb: 'A monthly embedded design team.', features: ['Dedicated designers', 'Weekly reviews', 'Unlimited requests'], featured: false },
    ],
    ...sharedDashboard,
    accent: 'rose',
    ...flags,
  },
  pulse: {
    layout: 'dashboard',
    brand: 'Pulse',
    logo: 'Activity',
    eyebrow: '',
    headline: 'Good morning, Maya',
    subheadline: "Here's what's happening across your workspace today.",
    primaryCta: 'New report',
    secondaryCta: 'Export',
    nav: ['Overview', 'Analytics', 'Customers', 'Billing'],
    featuresTitle: 'Recent invoices',
    featuresSubtitle: '',
    features: [],
    pricingTitle: '',
    pricingSubtitle: '',
    pricePeriod: '/month',
    plans: [],
    ...sharedDashboard,
    accent: 'blue',
    ...flags,
  },
  keystone: {
    layout: 'auth',
    brand: 'Keystone',
    logo: 'KeyRound',
    eyebrow: '',
    headline: 'Welcome back',
    subheadline: 'Sign in to continue to your workspace.',
    primaryCta: 'Sign in',
    secondaryCta: 'Create an account',
    nav: [],
    featuresTitle: '',
    featuresSubtitle: '',
    features: [],
    pricingTitle: '',
    pricingSubtitle: '',
    pricePeriod: '/month',
    plans: [],
    ...sharedDashboard,
    accent: 'blue',
    ...flags,
  },
}

export function presetConfig(id: PresetId, overrides: Partial<SiteConfig> = {}): SiteConfig {
  return structuredClone({ ...PRESETS[id], ...overrides })
}

/** Picks the closest content preset for a natural-language description. */
export function detectPreset(text: string): PresetId {
  const t = text.toLowerCase()
  if (/dashboard|admin|analytics panel|metrics|crm|back.?office/.test(t)) return 'pulse'
  if (/log ?in|sign ?in|sign ?up|auth|password|onboarding/.test(t)) return 'keystone'
  if (/coffee|shop|store|e-?commerce|product page|cart|checkout|bakery|fashion/.test(t)) return 'roastery'
  if (/portfolio|agency|studio|designer|photograph|freelanc/.test(t)) return 'studio'
  if (/financ|fintech|bank|invoice|payment|budget|accounting/.test(t)) return 'ledger'
  return 'aurora'
}

export function detectBrand(text: string): string | null {
  const match = text.match(/(?:called|named|for)\s+["“]?([A-Z][\w]+(?:\s[A-Z][\w]+)?)/)
  return match ? match[1] : null
}

export function detectAccent(text: string): Accent | null {
  const t = text.toLowerCase()
  if (/\b(blue|navy|azure|sky)\b/.test(t)) return 'blue'
  if (/\b(green|emerald|teal|mint)\b/.test(t)) return 'emerald'
  if (/\b(red|rose|pink|crimson)\b/.test(t)) return 'rose'
  if (/\b(orange|amber|yellow|gold)\b/.test(t)) return 'amber'
  if (/\b(purple|violet|indigo|lavender)\b/.test(t)) return 'violet'
  return null
}
