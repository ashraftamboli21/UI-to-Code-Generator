import { Collapsible } from 'radix-ui'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, ChevronDown, Info, Minus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge, SectionHeading, Spinner } from '@/components/ui/misc'
import { Segmented } from '@/components/ui/segmented'
import { Tip } from '@/components/ui/tooltip'
import { changePlan, openUI, PLAN_CREDITS, useStore, type Plan } from '@/lib/store'
import { cn, sleep } from '@/lib/utils'

type Billing = 'monthly' | 'yearly'

const PLANS: {
  id: Plan
  tagline: string
  price: Record<Billing, number>
  unit: string
  cta: string
  features: { label: string; tip?: string }[]
}[] = [
  {
    id: 'Free',
    tagline: 'For trying ideas and side projects.',
    price: { monthly: 0, yearly: 0 },
    unit: 'forever',
    cta: 'Start for free',
    features: [
      { label: `${PLAN_CREDITS.Free} AI credits / month`, tip: 'One credit = one generation.' },
      { label: 'Screenshot & prompt input' },
      { label: 'React, Vue, and HTML export' },
      { label: 'Community templates' },
    ],
  },
  {
    id: 'Pro',
    tagline: 'For designers and engineers shipping weekly.',
    price: { monthly: 24, yearly: 19 },
    unit: 'per month',
    cta: 'Upgrade to Pro',
    features: [
      { label: `${PLAN_CREDITS.Pro.toLocaleString()} AI credits / month`, tip: 'Unused credits do not roll over.' },
      { label: 'Figma import with tokens', tip: 'Variables, styles, and auto-layout are preserved.' },
      { label: 'All 5 frameworks & 4 styling modes' },
      { label: 'GitHub, CodeSandbox & StackBlitz export' },
      { label: 'Priority generation queue' },
    ],
  },
  {
    id: 'Team',
    tagline: 'For product teams collaborating on one system.',
    price: { monthly: 49, yearly: 39 },
    unit: 'per seat / month',
    cta: 'Start Team trial',
    features: [
      { label: `${PLAN_CREDITS.Team.toLocaleString()} pooled credits / month`, tip: 'Shared across every seat in the workspace.' },
      { label: 'Shared component library' },
      { label: 'Custom design-system mapping', tip: 'Generate code that uses your own components and tokens.' },
      { label: 'SSO, roles & audit log' },
      { label: 'Dedicated support' },
    ],
  },
]

const COMPARISON: { group: string; rows: { label: string; tip?: string; values: (boolean | string)[] }[] }[] = [
  {
    group: 'Generation',
    rows: [
      { label: 'Monthly AI credits', values: ['50', '1,000', '5,000 pooled'] },
      { label: 'Screenshot, sketch & prompt input', values: [true, true, true] },
      { label: 'Figma import', tip: 'Requires a link-shared file or a personal access token.', values: [false, true, true] },
      { label: 'Design-system mapping', tip: 'Map detected elements to components from your own library.', values: [false, false, true] },
    ],
  },
  {
    group: 'Code & export',
    rows: [
      { label: 'Frameworks', values: ['React, Vue, HTML', 'All 5', 'All 5'] },
      { label: 'Styled Components & SCSS', values: [false, true, true] },
      { label: 'GitHub / sandbox export', values: [false, true, true] },
    ],
  },
  {
    group: 'Workspace',
    rows: [
      { label: 'Projects', values: ['5', 'Unlimited', 'Unlimited'] },
      { label: 'Version history', values: ['7 days', '90 days', 'Unlimited'] },
      { label: 'SSO & audit log', values: [false, false, true] },
    ],
  },
]

function AnimatedPrice({ value }: { value: number }) {
  const reduce = useReducedMotion()
  return (
    <span className="relative inline-flex h-[1.1em] overflow-hidden tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={reduce ? false : { y: '100%', opacity: 0, filter: 'blur(4px)' }}
          animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
          exit={{ y: '-100%', opacity: 0, filter: 'blur(4px)' }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="inline-block"
        >
          ${value}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

export function Pricing() {
  const [billing, setBilling] = useState<Billing>('yearly')
  const [pending, setPending] = useState<Plan | null>(null)
  const plan = useStore((s) => s.plan)
  const user = useStore((s) => s.user)
  const navigate = useNavigate()

  const choose = async (id: Plan) => {
    if (id === 'Free') return navigate('/playground')
    if (!user) {
      openUI('signIn')
      toast('Sign in to upgrade', { description: 'Your current projects carry over automatically.' })
      return
    }
    setPending(id)
    await sleep(1000)
    changePlan(id)
    setPending(null)
    toast.success(id === 'Team' ? 'Team trial started' : 'Welcome to Pro', { description: `${PLAN_CREDITS[id].toLocaleString()} credits are now available.` })
  }

  return (
    <section id="pricing" className="relative scroll-mt-20 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-center text-center">
          <SectionHeading index="05" eyebrow="Pricing" align="center" title="Start free. Scale when it ships." description="Simple plans, transparent credits. Cancel or switch anytime." />
          <div className="mt-8 flex items-center gap-3">
            <Segmented
              label="Billing period"
              layoutId="billing"
              value={billing}
              onChange={setBilling}
              items={[
                { value: 'monthly', label: 'Monthly' },
                { value: 'yearly', label: 'Yearly' },
              ]}
            />
            <Badge tone="success">Save 20%</Badge>
          </div>
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {PLANS.map((p) => {
            const featured = p.id === 'Pro'
            const current = plan === p.id
            const card = (
              <div className={cn('relative flex h-full flex-col rounded-[19px] p-6 sm:p-7', featured ? 'bg-surface' : 'border border-line bg-surface/70')}>
                {featured && <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[19px] bg-[radial-gradient(120%_60%_at_50%_0%,color-mix(in_srgb,var(--accent)_14%,transparent),transparent_60%)]" />}
                <div className="relative flex items-center justify-between">
                  <h3 className="text-lg font-semibold">{p.id}</h3>
                  {featured && <Badge tone="accent">Most popular</Badge>}
                  {current && !featured && <Badge>Current plan</Badge>}
                </div>
                <p className="relative mt-1 text-sm text-muted">{p.tagline}</p>
                <div className="relative mt-6 flex items-end gap-2">
                  <span className="text-5xl font-semibold tracking-tight">
                    <AnimatedPrice value={p.price[billing]} />
                  </span>
                  <span className="pb-1.5 text-sm text-muted">{p.unit}</span>
                </div>
                <p className="relative mt-1 h-4 text-xs text-subtle">
                  {p.price.monthly > 0 && billing === 'yearly' ? `Billed $${p.price.yearly * 12} yearly` : p.price.monthly > 0 ? 'Billed monthly' : ''}
                </p>
                <Button
                  variant={featured ? 'primary' : 'secondary'}
                  size="lg"
                  className="relative mt-6 w-full"
                  disabled={current && p.id !== 'Free' ? true : pending !== null}
                  onClick={() => choose(p.id)}
                >
                  {pending === p.id && <Spinner />}
                  {current && p.id !== 'Free' ? 'Current plan' : p.cta}
                </Button>
                <ul className="relative mt-7 space-y-3 text-sm">
                  {p.features.map((f) => (
                    <li key={f.label} className="flex items-start gap-2.5">
                      <Check className={cn('mt-0.5 size-4 shrink-0', featured ? 'text-accent' : 'text-success')} />
                      <span className="flex-1 text-muted">{f.label}</span>
                      {f.tip && (
                        <Tip content={f.tip}>
                          <button aria-label={`About: ${f.label}`} className="mt-0.5 text-subtle hover:text-fg">
                            <Info className="size-3.5" />
                          </button>
                        </Tip>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.5, delay: PLANS.indexOf(p) * 0.08 }}
                className={cn(featured && 'rounded-[20px] bg-[linear-gradient(160deg,#a78bfa,#6366f1_45%,transparent_80%)] p-px shadow-[0_30px_80px_-30px_var(--glow)] lg:-my-3')}
              >
                {card}
              </motion.div>
            )
          })}
        </div>

        <Comparison />
      </div>
    </section>
  )
}

function Cell({ v }: { v: boolean | string }) {
  if (v === true) return <Check className="mx-auto size-4 text-success" aria-label="Included" />
  if (v === false) return <Minus className="mx-auto size-4 text-subtle/50" aria-label="Not included" />
  return <span className="text-sm text-muted">{v}</span>
}

function Comparison() {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} className="mt-10">
      <div className="flex justify-center">
        <Collapsible.Trigger asChild>
          <Button variant="ghost" size="sm">
            {open ? 'Hide' : 'Compare all'} features
            <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
          </Button>
        </Collapsible.Trigger>
      </div>
      <Collapsible.Content className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down">
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-surface/60">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="px-5 py-4 text-sm font-medium text-muted">
                  Features
                </th>
                {PLANS.map((p) => (
                  <th key={p.id} scope="col" className="w-44 px-5 py-4 text-center text-sm font-semibold">
                    {p.id}
                  </th>
                ))}
              </tr>
            </thead>
            {COMPARISON.map((g) => (
              <tbody key={g.group}>
                <tr>
                  <th colSpan={4} scope="colgroup" className="bg-surface-2/50 px-5 py-2 font-mono text-[11px] font-normal tracking-wider text-subtle uppercase">
                    {g.group}
                  </th>
                </tr>
                {g.rows.map((r) => (
                  <tr key={r.label} className="border-t border-line/60">
                    <th scope="row" className="px-5 py-3 text-sm font-normal">
                      <span className="inline-flex items-center gap-1.5">
                        {r.label}
                        {r.tip && <InfoTip tip={r.tip} label={r.label} />}
                      </span>
                    </th>
                    {r.values.map((v, i) => (
                      <td key={i} className="px-5 py-3 text-center">
                        <Cell v={v} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  )
}

function InfoTip({ tip, label }: { tip: string; label: string }): ReactNode {
  return (
    <Tip content={tip}>
      <button aria-label={`About: ${label}`} className="text-subtle hover:text-fg">
        <Info className="size-3.5" />
      </button>
    </Tip>
  )
}
