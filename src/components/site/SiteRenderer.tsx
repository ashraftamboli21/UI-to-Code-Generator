import { createElement, memo, useMemo, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { twMerge } from 'tailwind-merge'
import { interpolate, resolvePath } from '@/lib/site/codegen'
import { buildSpec, type SNode, type Section } from '@/lib/site/spec'
import { ACCENTS, type SiteConfig } from '@/lib/site/types'
import { SITE_ICONS } from './icons'

const ATTR_RENAME: Record<string, string> = { for: 'htmlFor', autocomplete: 'autoComplete', class: 'className' }

type Scope = Record<string, unknown>
type Ctx = { component: string; state: Record<string, boolean>; toggle: (key: string) => void }

function renderNode(node: SNode, scope: Scope, ctx: Ctx, key?: string | number): ReactNode {
  if (node.each) {
    const items = (resolvePath(node.each.items, scope) as unknown[]) ?? []
    return items.map((item, i) => renderEl(node, { ...scope, [node.each!.as]: item }, ctx, `${key ?? ''}-${i}`))
  }
  if (node.show && !ctx.state[node.show]) return null
  return renderEl(node, scope, ctx, key)
}

function renderEl(node: SNode, scope: Scope, ctx: Ctx, key?: string | number): ReactNode {
  if (node.tag === 'icon') {
    const name = node.icon ?? String(resolvePath(node.dynIcon!, scope))
    const Icon = SITE_ICONS[name] ?? SITE_ICONS.Zap
    return <Icon key={key} className={node.tw} aria-hidden />
  }
  const props: Record<string, unknown> = { key }
  const on = node.cond ? Boolean(resolvePath(node.cond.when, scope)) : false
  props.className = node.cond ? twMerge(node.tw, on ? node.cond.tw : node.cond.else) : node.tw || undefined
  if (node.name) {
    props['data-node'] = node.name
    props['data-component'] = ctx.component
  }
  for (const [k, v] of Object.entries(node.attrs ?? {})) {
    const whole = v.match(/^\{([^}]+)\}$/)
    const value = whole ? (resolvePath(whole[1], { ...ctx.state, ...scope }) ?? false) : interpolate(v, scope)
    props[ATTR_RENAME[k] ?? k] = k === 'required' ? true : typeof value === 'boolean' ? String(value) : value
  }
  if (node.action) {
    const action = node.action
    props.onClick = () => ctx.toggle(action)
  }
  if (node.tag === 'form') props.onSubmit = (e: Event) => e.preventDefault()
  if (node.tag === 'input') return createElement('input', { ...props, readOnly: false })
  const children = (node.children ?? []).map((ch, i) => (typeof ch === 'string' ? interpolate(ch, scope) : renderNode(ch, scope, ctx, i)))
  return createElement(node.tag, props, ...children)
}

function SectionView({ section }: { section: Section }) {
  const [state, setState] = useState<Record<string, boolean>>({})
  const scope = useMemo(() => Object.fromEntries(section.data.map((d) => [d.name, d.items])), [section.data])
  const ctx: Ctx = {
    component: section.component,
    state,
    toggle: (k) => setState((s) => ({ ...s, [k]: !s[k] })),
  }
  return <>{renderNode(section.root, scope, ctx)}</>
}

/** Live, interactive render of the generated site, driven by the same spec as the code generator. */
export const SiteRenderer = memo(function SiteRenderer({
  config,
  responsive = true,
  className,
  style,
}: {
  config: SiteConfig
  responsive?: boolean
  className?: string
  style?: CSSProperties
}) {
  const spec = useMemo(() => buildSpec(config), [config])
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const anchor = (e.target as HTMLElement).closest('a')
    if (!anchor) return
    e.preventDefault()
    const href = anchor.getAttribute('href') ?? ''
    if (href.length > 1 && href.startsWith('#')) {
      const root = e.currentTarget
      const target = root.querySelector<HTMLElement>(`[id="${href.slice(1)}"]`)
      const scroller = root.closest<HTMLElement>('[data-site-scroll]')
      if (target && scroller) scroller.scrollTo({ top: target.offsetTop - 64, behavior: 'smooth' })
    }
  }
  return (
    <div
      className={twMerge('@container site-frame bg-white text-left', className)}
      style={{ '--site-accent': ACCENTS[config.accent].hex, ...(responsive ? {} : { minWidth: 1100 }), ...style } as CSSProperties}
      onClick={onClick}
    >
      {createElement(
        spec.shell.tag,
        { className: spec.shell.tw, 'data-node': spec.shell.name, 'data-component': 'App' },
        spec.sections.map((s) => <SectionView key={s.component} section={s} />),
      )}
    </div>
  )
})
