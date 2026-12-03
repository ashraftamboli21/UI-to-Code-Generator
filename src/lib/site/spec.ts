import { slugify } from '../utils'
import type { SiteConfig } from './types'

export type Child = SNode | string

/** A framework-neutral UI node. `{expr}` in text/attrs refers to loop variables or state. */
export type SNode = {
  tag: string
  name?: string
  tw?: string
  attrs?: Record<string, string>
  children?: Child[]
  each?: { items: string; as: string; key: string }
  icon?: string
  dynIcon?: string
  size?: number
  show?: string
  action?: string
  cond?: { when: string; key: string; tw: string; else: string }
}

export type DataField = 'string' | 'boolean' | 'icon' | 'string[]'
export type DataSet = { name: string; type: string; fields: Record<string, DataField>; items: Record<string, unknown>[] }
export type Section = { component: string; root: SNode; data: DataSet[]; state: string[] }
export type Spec = { title: string; shell: SNode; sections: Section[] }

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

function el(tag: string, name: string | undefined, tw: string, children?: Child[], extra?: Partial<SNode>): SNode {
  return { tag, name, tw, children, ...extra }
}

export function buildSpec(c: SiteConfig): Spec {
  const focus = c.a11y
    ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site focus-visible:ring-offset-2'
    : ''
  const hidden = c.a11y ? { 'aria-hidden': 'true' } : undefined
  const ico = (icon: string, tw: string, size: number): SNode => ({ tag: 'icon', icon, tw, size, attrs: hidden })
  const dynIco = (expr: string, tw: string, size: number): SNode => ({ tag: 'icon', dynIcon: expr, tw, size, attrs: hidden })
  const card = cx(
    c.modern ? 'rounded-2xl' : 'rounded-xl',
    c.animations && 'transition duration-300 hover:-translate-y-1 hover:shadow-lg',
  )
  const fade = c.animations ? 'animate-fade-up' : ''

  if (c.layout === 'dashboard') return dashboardSpec(c, { focus, ico, dynIco, card })
  if (c.layout === 'auth') return authSpec(c, { focus, ico, card })

  const links = c.nav.map((label) => ({ label, href: `#${slugify(label)}` }))

  const navbar: Section = {
    component: 'Navbar',
    state: c.mobileNav ? ['menuOpen'] : [],
    data: [{ name: 'links', type: 'NavLink', fields: { label: 'string', href: 'string' }, items: links }],
    root: el(
      'header',
      'navbar',
      cx('sticky top-0 z-20 border-b border-zinc-200', c.modern ? 'bg-white/80 backdrop-blur-md' : 'bg-white'),
      [
        el(
          'nav',
          'navbar-inner',
          'mx-auto flex max-w-6xl items-center justify-between px-6 py-4',
          [
            el('a', 'navbar-brand', cx('flex items-center gap-2 text-lg font-semibold tracking-tight text-zinc-950', focus), [ico(c.logo, 'size-6 text-site', 24), c.brand], { attrs: { href: '#' } }),
            el('ul', 'navbar-links', 'hidden items-center gap-8 @3xl:flex', [
              el('li', undefined, '', [
                el('a', 'navbar-link', cx('text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-950', focus), ['{link.label}'], { attrs: { href: '{link.href}' } }),
              ], { each: { items: 'links', as: 'link', key: 'link.label' } }),
            ]),
            el('div', 'navbar-actions', 'hidden items-center gap-3 @3xl:flex', [
              el('a', 'navbar-signin', cx('text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-950', focus), ['Sign in'], { attrs: { href: '#' } }),
              el('a', 'navbar-cta', cx('bg-site px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90', c.modern ? 'rounded-full' : 'rounded-lg', focus), ['Get started'], { attrs: { href: '#' } }),
            ]),
            ...(c.mobileNav
              ? [
                  el('button', 'navbar-toggle', cx('inline-flex size-10 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 @3xl:hidden', focus), [ico('Menu', 'size-5', 20)], {
                    action: 'menuOpen',
                    attrs: { type: 'button', 'aria-label': 'Toggle menu', 'aria-expanded': '{menuOpen}' },
                  }),
                ]
              : []),
          ],
          { attrs: c.a11y ? { 'aria-label': 'Primary' } : undefined },
        ),
        ...(c.mobileNav
          ? [
              el('div', 'navbar-mobile', 'flex flex-col border-t border-zinc-200 px-6 py-4 @3xl:hidden', [
                el('a', 'navbar-mobile-link', cx('py-2 text-sm font-medium text-zinc-700', focus), ['{link.label}'], {
                  each: { items: 'links', as: 'link', key: 'link.label' },
                  attrs: { href: '{link.href}' },
                }),
                el('a', 'navbar-mobile-cta', cx('mt-3 rounded-lg bg-site px-4 py-2.5 text-center text-sm font-semibold text-white', focus), ['Get started'], { attrs: { href: '#' } }),
              ], { show: 'menuOpen' }),
            ]
          : []),
      ],
    ),
  }

  const hero: Section = {
    component: 'Hero',
    state: [],
    data: [],
    root: el('section', 'hero', 'mx-auto max-w-6xl px-6 pt-20 pb-24 text-center @3xl:pt-28 @3xl:pb-32', [
      el(
        'span',
        'hero-eyebrow',
        cx(
          'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium',
          c.modern ? 'border-site/20 bg-site/5 text-site' : 'border-zinc-200 bg-white text-zinc-600',
          fade,
        ),
        [c.eyebrow],
      ),
      el(
        'h1',
        'hero-title',
        cx(
          'mx-auto mt-6 max-w-3xl font-semibold tracking-tight',
          c.mobileOptimized ? 'text-3xl text-balance @2xl:text-5xl @3xl:text-6xl' : 'text-5xl @3xl:text-6xl',
          c.modern ? 'bg-linear-to-b from-zinc-950 to-zinc-500 bg-clip-text text-transparent' : 'text-zinc-950',
          fade,
        ),
        [c.headline],
      ),
      el(
        'p',
        'hero-subtitle',
        cx('mx-auto mt-6 max-w-xl leading-8 text-zinc-600', c.mobileOptimized ? 'text-base @2xl:text-lg' : 'text-lg', fade),
        [c.subheadline],
      ),
      el(
        'div',
        'hero-actions',
        cx('mt-10 flex items-center justify-center gap-3', c.mobileOptimized && 'flex-col @2xl:flex-row', fade),
        [
          el(
            'a',
            'hero-primary',
            cx(
              'inline-flex items-center gap-2 bg-site px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90',
              c.modern ? 'rounded-full shadow-lg shadow-site/25' : 'rounded-lg shadow-sm',
              c.mobileOptimized && 'w-full justify-center @2xl:w-auto',
              focus,
            ),
            [c.primaryCta, ico('ArrowRight', 'size-4', 16)],
            { attrs: { href: '#pricing' } },
          ),
          el(
            'a',
            'hero-secondary',
            cx(
              'inline-flex items-center gap-2 border border-zinc-200 bg-white px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-50',
              c.modern ? 'rounded-full' : 'rounded-lg',
              c.mobileOptimized && 'w-full justify-center @2xl:w-auto',
              focus,
            ),
            [c.secondaryCta],
            { attrs: { href: '#features' } },
          ),
        ],
      ),
    ]),
  }

  const features: Section = {
    component: 'Features',
    state: [],
    data: [
      {
        name: 'features',
        type: 'Feature',
        fields: { title: 'string', description: 'string', icon: 'icon' },
        items: c.features,
      },
    ],
    root: el('section', 'features', 'border-t border-zinc-100 bg-white py-24', [
      el('div', 'features-inner', 'mx-auto max-w-6xl px-6', [
        el('div', 'features-header', 'mx-auto max-w-2xl text-center', [
          el('h2', 'features-title', 'text-3xl font-semibold tracking-tight text-zinc-950 @3xl:text-4xl', [c.featuresTitle]),
          el('p', 'features-subtitle', 'mt-4 text-base leading-7 text-zinc-600', [c.featuresSubtitle]),
        ]),
        el('div', 'features-grid', 'mt-14 grid gap-6 @3xl:grid-cols-3', [
          el(
            'article',
            'feature-card',
            cx('border p-6', card, c.modern ? 'border-zinc-200/70 bg-zinc-50/50' : 'border-zinc-200 bg-white'),
            [
              el('div', 'feature-icon', 'flex size-10 items-center justify-center rounded-lg bg-site/10 text-site', [dynIco('feature.icon', 'size-5', 20)]),
              el('h3', 'feature-title', 'mt-5 text-base font-semibold text-zinc-950', ['{feature.title}']),
              el('p', 'feature-description', 'mt-2 text-sm leading-6 text-zinc-600', ['{feature.description}']),
            ],
            { each: { items: 'features', as: 'feature', key: 'feature.title' } },
          ),
        ]),
      ]),
    ], { attrs: { id: 'features' } }),
  }

  const pricing: Section = {
    component: 'Pricing',
    state: [],
    data: [
      {
        name: 'plans',
        type: 'Plan',
        fields: { name: 'string', price: 'string', blurb: 'string', features: 'string[]', featured: 'boolean' },
        items: c.plans,
      },
    ],
    root: el('section', 'pricing', 'bg-zinc-50 py-24', [
      el('div', 'pricing-inner', 'mx-auto max-w-6xl px-6', [
        el('div', 'pricing-header', 'mx-auto max-w-2xl text-center', [
          el('h2', 'pricing-title', 'text-3xl font-semibold tracking-tight text-zinc-950 @3xl:text-4xl', [c.pricingTitle]),
          el('p', 'pricing-subtitle', 'mt-4 text-base leading-7 text-zinc-600', [c.pricingSubtitle]),
        ]),
        el('div', 'pricing-grid', 'mt-14 grid gap-6 @3xl:grid-cols-3', [
          el(
            'article',
            'plan-card',
            cx('flex flex-col bg-white p-8', card),
            [
              el('h3', 'plan-name', 'text-sm font-semibold text-zinc-950', ['{plan.name}']),
              el('p', 'plan-blurb', 'mt-2 text-sm text-zinc-600', ['{plan.blurb}']),
              el('p', 'plan-price', 'mt-6 flex items-baseline gap-1', [
                el('span', 'plan-amount', 'text-4xl font-semibold tracking-tight text-zinc-950', ['{plan.price}']),
                el('span', 'plan-period', 'text-sm text-zinc-500', [c.pricePeriod]),
              ]),
              el('ul', 'plan-features', 'mt-8 flex flex-1 flex-col gap-3', [
                el('li', 'plan-feature', 'flex items-center gap-3 text-sm text-zinc-700', [ico('Check', 'size-4 text-site', 16), '{item}'], {
                  each: { items: 'plan.features', as: 'item', key: 'item' },
                }),
              ]),
              el('a', 'plan-cta', cx('mt-8 rounded-lg px-4 py-2.5 text-center text-sm font-semibold transition', focus), ['Choose {plan.name}'], {
                attrs: { href: '#' },
                cond: {
                  when: 'plan.featured',
                  key: 'featured',
                  tw: 'bg-site text-white hover:opacity-90',
                  else: 'border border-zinc-200 text-zinc-950 hover:bg-zinc-50',
                },
              }),
            ],
            {
              each: { items: 'plans', as: 'plan', key: 'plan.name' },
              cond: { when: 'plan.featured', key: 'featured', tw: 'border-2 border-site shadow-xl', else: 'border border-zinc-200' },
            },
          ),
        ]),
      ]),
    ], { attrs: { id: 'pricing' } }),
  }

  return {
    title: c.brand,
    shell: el('div', 'page', 'min-h-screen bg-white font-sans text-zinc-950 antialiased'),
    sections: [navbar, hero, features, pricing],
  }
}

type Helpers = {
  focus: string
  ico: (icon: string, tw: string, size: number) => SNode
  dynIco: (expr: string, tw: string, size: number) => SNode
  card: string
}

function dashboardSpec(c: SiteConfig, h: Helpers): Spec {
  const navData: DataSet = {
    name: 'navItems',
    type: 'NavItem',
    fields: { label: 'string', icon: 'icon', active: 'boolean' },
    items: c.navItems,
  }
  const link = (name: string) =>
    el('a', name, cx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium', h.focus), [h.dynIco('item.icon', 'size-4', 16), '{item.label}'], {
      each: { items: 'navItems', as: 'item', key: 'item.label' },
      attrs: { href: '#' },
      cond: { when: 'item.active', key: 'active', tw: 'bg-site/10 text-site', else: 'text-zinc-600 hover:bg-zinc-100' },
    })

  const sidebar: Section = {
    component: 'Sidebar',
    state: [],
    data: [navData],
    root: el('aside', 'sidebar', 'hidden w-64 shrink-0 flex-col border-r border-zinc-200 bg-white p-5 @3xl:flex', [
      el('a', 'sidebar-brand', 'flex items-center gap-2 px-2 text-base font-semibold tracking-tight', [h.ico(c.logo, 'size-6 text-site', 24), c.brand], { attrs: { href: '#' } }),
      el('nav', 'sidebar-nav', 'mt-8 flex flex-col gap-1', [link('sidebar-link')], { attrs: c.a11y ? { 'aria-label': 'Main' } : undefined }),
    ]),
  }

  const overview: Section = {
    component: 'Overview',
    state: c.mobileNav ? ['menuOpen'] : [],
    data: [
      ...(c.mobileNav ? [navData] : []),
      { name: 'stats', type: 'Stat', fields: { label: 'string', value: 'string', delta: 'string' }, items: c.stats },
      { name: 'rows', type: 'Invoice', fields: { name: 'string', meta: 'string', amount: 'string', status: 'string' }, items: c.rows },
    ],
    root: el('main', 'overview', 'min-w-0 flex-1 p-6 @3xl:p-10', [
      ...(c.mobileNav
        ? [
            el('div', 'overview-mobilebar', 'mb-6 flex items-center justify-between @3xl:hidden', [
              el('span', 'overview-brand', 'flex items-center gap-2 text-base font-semibold', [h.ico(c.logo, 'size-6 text-site', 24), c.brand]),
              el('button', 'overview-toggle', cx('inline-flex size-10 items-center justify-center rounded-lg border border-zinc-200 bg-white', h.focus), [h.ico('Menu', 'size-5', 20)], {
                action: 'menuOpen',
                attrs: { type: 'button', 'aria-label': 'Toggle menu', 'aria-expanded': '{menuOpen}' },
              }),
            ]),
            el('nav', 'overview-mobile-nav', 'mb-6 flex flex-col gap-1 rounded-xl border border-zinc-200 bg-white p-2 @3xl:hidden', [link('overview-mobile-link')], { show: 'menuOpen' }),
          ]
        : []),
      el('header', 'overview-header', 'flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between', [
        el('div', undefined, '', [
          el('h1', 'overview-title', 'text-2xl font-semibold tracking-tight text-zinc-950', [c.headline]),
          el('p', 'overview-subtitle', 'mt-1 text-sm text-zinc-600', [c.subheadline]),
        ]),
        el('a', 'overview-cta', cx('inline-flex items-center justify-center gap-2 rounded-lg bg-site px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90', h.focus), [h.ico('Plus', 'size-4', 16), c.primaryCta], { attrs: { href: '#' } }),
      ]),
      el('div', 'stats-grid', 'mt-8 grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-4', [
        el('div', 'stat-card', cx('border border-zinc-200 bg-white p-5', h.card), [
          el('p', 'stat-label', 'text-sm text-zinc-500', ['{stat.label}']),
          el('p', 'stat-value', 'mt-2 text-2xl font-semibold tracking-tight text-zinc-950', ['{stat.value}']),
          el('p', 'stat-delta', 'mt-1 text-xs font-medium text-emerald-600', ['{stat.delta}']),
        ], { each: { items: 'stats', as: 'stat', key: 'stat.label' } }),
      ]),
      el('div', 'table-card', cx('mt-6 overflow-hidden border border-zinc-200 bg-white', c.modern ? 'rounded-2xl' : 'rounded-xl'), [
        el('div', 'table-header', 'flex items-center justify-between border-b border-zinc-200 px-5 py-4', [
          el('h2', 'table-title', 'text-sm font-semibold text-zinc-950', [c.featuresTitle]),
          el('a', 'table-link', cx('text-sm font-medium text-site', h.focus), ['View all'], { attrs: { href: '#' } }),
        ]),
        el('div', 'table-row', 'flex items-center justify-between gap-4 border-b border-zinc-100 px-5 py-3.5 text-sm', [
          el('div', 'row-main', 'min-w-0 flex-1', [
            el('p', 'row-name', 'font-medium text-zinc-950', ['{row.name}']),
            el('p', 'row-meta', 'text-xs text-zinc-500', ['{row.meta}']),
          ]),
          el('span', 'row-amount', 'font-medium tabular-nums text-zinc-950', ['{row.amount}']),
          el('span', 'row-status', 'hidden rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700 @2xl:inline-flex', ['{row.status}']),
        ], { each: { items: 'rows', as: 'row', key: 'row.name' } }),
      ]),
    ]),
  }

  return {
    title: c.brand,
    shell: el('div', 'app-shell', 'flex min-h-screen bg-zinc-50 font-sans text-zinc-950 antialiased'),
    sections: [sidebar, overview],
  }
}

function authSpec(c: SiteConfig, h: Omit<Helpers, 'dynIco'>): Spec {
  const field = (label: string, type: string, placeholder: string) =>
    el('label', 'auth-label', 'flex flex-col gap-1.5 text-sm font-medium text-zinc-700', [
      label,
      el('input', 'auth-input', 'rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-950 outline-none focus:border-site focus:ring-2 focus:ring-site/20', undefined, {
        attrs: { type, name: type, placeholder, ...(c.a11y ? { required: 'true', autocomplete: type === 'email' ? 'email' : 'current-password' } : {}) },
      }),
    ])

  const form: Section = {
    component: 'LoginForm',
    state: [],
    data: [],
    root: el('div', 'auth-card', cx('w-full max-w-sm border border-zinc-200 bg-white p-8', c.modern ? 'rounded-3xl shadow-xl' : 'rounded-2xl shadow-sm', c.animations && 'animate-fade-up'), [
      el('div', 'auth-logo', 'flex size-11 items-center justify-center rounded-xl bg-site/10 text-site', [h.ico(c.logo, 'size-6', 24)]),
      el('h1', 'auth-title', 'mt-6 text-2xl font-semibold tracking-tight text-zinc-950', [c.headline]),
      el('p', 'auth-subtitle', 'mt-2 text-sm text-zinc-600', [c.subheadline]),
      el('form', 'auth-form', 'mt-8 flex flex-col gap-4', [
        field('Email', 'email', 'you@company.com'),
        field('Password', 'password', '••••••••'),
        el('button', 'auth-submit', cx('mt-2 rounded-lg bg-site px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90', h.focus), [c.primaryCta], { attrs: { type: 'submit' } }),
      ]),
      el('p', 'auth-footer', 'mt-6 text-center text-sm text-zinc-600', [
        'New here? ',
        el('a', 'auth-link', cx('font-semibold text-site', h.focus), [c.secondaryCta], { attrs: { href: '#' } }),
      ]),
    ]),
  }

  return {
    title: c.brand,
    shell: el(
      'main',
      'auth-page',
      cx('flex min-h-screen items-center justify-center px-6 py-16 font-sans text-zinc-950 antialiased', c.modern ? 'bg-linear-to-b from-white to-site/10' : 'bg-zinc-50'),
    ),
    sections: [form],
  }
}

/** Visits every node in a tree (including the root). */
export function walk(node: SNode, visit: (n: SNode) => void) {
  visit(node)
  node.children?.forEach((ch) => typeof ch !== 'string' && walk(ch, visit))
}
