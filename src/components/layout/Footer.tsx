import { ArrowRight, Check, CircleCheck, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { DiscordIcon, GitHubIcon, XIcon, YouTubeIcon } from '@/components/ui/brand-icons'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/misc'
import { openUI } from '@/lib/store'
import { cn, sleep } from '@/lib/utils'
import { LegalDialog, type LegalDoc } from './LegalDialog'
import { Logo } from './Logo'

type FooterLink = { label: string; to?: string; onClick?: () => void }

export function Footer() {
  const [legal, setLegal] = useState<LegalDoc | null>(null)
  const columns: { title: string; links: FooterLink[] }[] = [
    {
      title: 'Product',
      links: [
        { label: 'Playground', to: '/playground' },
        { label: 'Dashboard', to: '/dashboard' },
        { label: 'Keyboard shortcuts', onClick: () => openUI('shortcuts') },
      ],
    },
    {
      title: 'Legal',
      links: [
        { label: 'Privacy Policy', onClick: () => setLegal('privacy') },
        { label: 'Terms of Service', onClick: () => setLegal('terms') },
      ],
    },
  ]

  return (
    <footer className="relative isolate overflow-hidden border-t border-line">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_100%,color-mix(in_srgb,var(--accent)_18%,transparent),transparent_70%)]" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-grid [mask-image:linear-gradient(to_top,black,transparent_70%)] opacity-60" />
      <div className="mx-auto max-w-7xl px-4 pt-20 sm:px-6">
        <div className="grid gap-14 lg:grid-cols-[1.2fr_2fr]">
          <div className="max-w-sm">
            <Logo />
            <p className="mt-4 text-sm leading-6 text-muted">From pixels to production. Turn screenshots into clean, responsive frontend code.</p>
            <Newsletter />
            <div className="mt-6 flex gap-1">
              {[
                { label: 'GitHub', href: 'https://github.com', icon: <GitHubIcon className="size-4" /> },
                { label: 'X (Twitter)', href: 'https://x.com', icon: <XIcon className="size-3.5" /> },
                { label: 'Discord', href: 'https://discord.com', icon: <DiscordIcon className="size-4" /> },
                { label: 'YouTube', href: 'https://youtube.com', icon: <YouTubeIcon className="size-4" /> },
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={s.label}
                  className="flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg"
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-10 sm:grid-cols-2 lg:justify-items-start">
            {columns.map((col) => (
              <div key={col.title}>
                <h3 className="font-mono text-[11px] tracking-wider text-subtle uppercase">{col.title}</h3>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      {l.to ? (
                        <Link to={l.to} className="text-sm text-muted transition-colors hover:text-fg">
                          {l.label}
                        </Link>
                      ) : (
                        <button onClick={l.onClick} className="text-left text-sm text-muted transition-colors hover:text-fg">
                          {l.label}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-16 flex flex-col gap-4 border-t border-line py-6 text-xs text-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Frameshift Labs, Inc. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <span className="flex items-center gap-1.5">
              <span className="relative flex size-2">
                <span className="absolute inset-0 animate-ping rounded-full bg-success/60" />
                <span className="relative size-2 rounded-full bg-success" />
              </span>
              All systems operational
            </span>
            <button className="transition-colors hover:text-fg" onClick={() => setLegal('privacy')}>
              Privacy
            </button>
            <button className="transition-colors hover:text-fg" onClick={() => setLegal('terms')}>
              Terms
            </button>
          </div>
        </div>
      </div>
      <div aria-hidden className="pointer-events-none -mb-[4.5vw] text-center text-[19vw] leading-[0.8] font-semibold tracking-[-0.06em] select-none">
        <span className="bg-[linear-gradient(180deg,color-mix(in_srgb,var(--fg)_16%,transparent)_0%,transparent_85%)] bg-clip-text text-transparent">frameshift</span>
      </div>
      <LegalDialog doc={legal} onClose={() => setLegal(null)} />
    </footer>
  )
}

function Newsletter() {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [error, setError] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setStatus('error')
      setError('Enter a valid email address.')
      return
    }
    setStatus('loading')
    await sleep(900)
    setStatus('done')
    toast.success('You’re subscribed', { description: `Product updates will go to ${email.trim()}.` })
  }

  if (status === 'done') {
    return (
      <p className="mt-6 flex items-center gap-2 rounded-xl border border-success/25 bg-success/10 px-3 py-2.5 text-sm text-success">
        <CircleCheck className="size-4" /> You’re on the list — watch your inbox for the next release.
      </p>
    )
  }
  return (
    <form onSubmit={submit} noValidate className="mt-6">
      <label htmlFor="newsletter" className="text-sm font-medium">
        Product updates, monthly
      </label>
      <div className={cn('mt-2 flex items-center gap-1.5 rounded-xl border bg-surface p-1 transition-colors focus-within:border-accent/60', status === 'error' ? 'border-danger/60' : 'border-line')}>
        <Mail className="ml-2 size-4 shrink-0 text-subtle" aria-hidden />
        <input
          id="newsletter"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (status === 'error') setStatus('idle')
          }}
          placeholder="you@company.com"
          aria-invalid={status === 'error'}
          aria-describedby={status === 'error' ? 'newsletter-error' : undefined}
          className="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle"
        />
        <Button type="submit" size="sm" variant="inverse" disabled={status === 'loading'}>
          {status === 'loading' ? <Spinner className="size-3.5" /> : <ArrowRight className="size-3.5" />}
          Subscribe
        </Button>
      </div>
      {status === 'error' && (
        <p id="newsletter-error" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
      <p className="mt-2 flex items-center gap-1.5 text-xs text-subtle">
        <Check className="size-3" /> No spam. Unsubscribe anytime.
      </p>
    </form>
  )
}
