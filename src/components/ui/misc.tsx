import type { ComponentProps, ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Kbd({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded border border-line bg-surface-2 px-1 font-mono text-[10.5px] font-medium text-muted',
        className,
      )}
    >
      {children}
    </kbd>
  )
}

const badgeTones = {
  neutral: 'border-line bg-surface-2 text-muted',
  accent: 'border-accent/25 bg-accent/10 text-accent',
  success: 'border-success/25 bg-success/10 text-success',
  danger: 'border-danger/25 bg-danger/10 text-danger',
  warning: 'border-warning/25 bg-warning/10 text-warning',
}

export function Badge({ tone = 'neutral', className, ...props }: ComponentProps<'span'> & { tone?: keyof typeof badgeTones }) {
  return (
    <span
      className={cn('inline-flex h-5 items-center gap-1 rounded-full border px-2 text-[11px] font-medium whitespace-nowrap', badgeTones[tone], className)}
      {...props}
    />
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton rounded-md', className)} />
}

export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle aria-hidden className={cn('size-4 animate-spin', className)} />
}

export function Eyebrow({ index, children, className }: { index?: string; children: ReactNode; className?: string }) {
  return (
    <p className={cn('flex items-center gap-2 font-mono text-xs tracking-wide text-accent uppercase', className)}>
      {index && <span className="text-subtle">{index}</span>}
      <span aria-hidden className="h-px w-6 bg-accent/50" />
      {children}
    </p>
  )
}

export function SectionHeading({
  index,
  eyebrow,
  title,
  description,
  align = 'left',
  className,
}: {
  index?: string
  eyebrow: string
  title: ReactNode
  description?: ReactNode
  align?: 'left' | 'center'
  className?: string
}) {
  return (
    <div className={cn('max-w-2xl', align === 'center' && 'mx-auto text-center', className)}>
      <Eyebrow index={index} className={align === 'center' ? 'justify-center' : undefined}>
        {eyebrow}
      </Eyebrow>
      <h2 className="mt-4 text-3xl font-semibold tracking-tight text-balance sm:text-[2.6rem] sm:leading-[1.1]">{title}</h2>
      {description && <p className="mt-4 text-base leading-7 text-pretty text-muted sm:text-lg">{description}</p>}
    </div>
  )
}

/** Figma-style selection frame: corner handles around children. */
export function SelectionFrame({ label, className, children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn('relative', className)}>
      <div aria-hidden className="pointer-events-none absolute -inset-1.5 rounded-[inherit] border border-accent/70">
        {['-left-1 -top-1', '-right-1 -top-1', '-left-1 -bottom-1', '-right-1 -bottom-1'].map((pos) => (
          <span key={pos} className={cn('absolute size-2 border border-accent bg-bg', pos)} />
        ))}
        {label && (
          <span className="absolute -top-6 left-0 rounded bg-accent px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-white">
            {label}
          </span>
        )}
      </div>
      {children}
    </div>
  )
}
