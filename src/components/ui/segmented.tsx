import { Tabs, ToggleGroup } from 'radix-ui'
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Tip } from './tooltip'

export type SegmentItem<T extends string> = { value: T; label: ReactNode; icon?: ReactNode; disabled?: string | null; hideLabel?: boolean }

const sizeCls = {
  sm: 'h-7 px-2.5 text-xs gap-1.5',
  md: 'h-8 px-3 text-[13px] gap-2',
}

/** Single-select control with a sliding indicator (radio semantics via Radix ToggleGroup). */
export function Segmented<T extends string>({
  value,
  onChange,
  items,
  layoutId,
  size = 'md',
  className,
  label,
  stretch,
}: {
  value: T
  onChange: (v: T) => void
  items: SegmentItem<T>[]
  layoutId: string
  size?: 'sm' | 'md'
  className?: string
  label: string
  stretch?: boolean
}) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      className={cn('inline-flex rounded-[10px] border border-line bg-surface-2/70 p-0.5', stretch && 'flex w-full', className)}
    >
      {items.map((it) => {
        const active = it.value === value
        const btn = (
          <ToggleGroup.Item
            key={it.value}
            value={it.value}
            disabled={!!it.disabled}
            aria-label={it.hideLabel && typeof it.label === 'string' ? it.label : undefined}
            className={cn(
              'relative z-0 inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap text-muted transition-colors outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-accent/60 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-muted [&_svg]:size-3.5',
              sizeCls[size],
              stretch && 'flex-1',
              active && 'text-fg',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                aria-hidden
                className="absolute inset-0 -z-10 rounded-lg border border-line bg-elevated shadow-[0_1px_2px_rgb(0_0_0/0.15)]"
                transition={{ type: 'spring', bounce: 0.18, duration: 0.42 }}
              />
            )}
            {it.icon}
            {!it.hideLabel && it.label}
          </ToggleGroup.Item>
        )
        if (it.disabled) {
          return (
            <Tip key={it.value} content={it.disabled}>
              <span className={cn('inline-flex', stretch && 'flex-1')} tabIndex={0}>
                {btn}
              </span>
            </Tip>
          )
        }
        if (it.hideLabel) {
          return (
            <Tip key={it.value} content={it.label}>
              {btn}
            </Tip>
          )
        }
        return btn
      })}
    </ToggleGroup.Root>
  )
}

export const TabsRoot = Tabs.Root
export const TabsContent = Tabs.Content

/** Tab list with an animated active indicator (true tab semantics via Radix Tabs). */
export function TabsBar<T extends string>({
  value,
  items,
  layoutId,
  className,
  variant = 'pill',
  label,
}: {
  value: T
  items: { value: T; label: ReactNode; icon?: ReactNode }[]
  layoutId: string
  className?: string
  variant?: 'pill' | 'underline'
  label: string
}) {
  return (
    <Tabs.List
      aria-label={label}
      className={cn(
        variant === 'pill' ? 'inline-flex gap-0.5 rounded-xl border border-line bg-surface-2/60 p-1' : 'flex gap-1 border-b border-line',
        'no-scrollbar max-w-full overflow-x-auto',
        className,
      )}
    >
      {items.map((it) => {
        const active = it.value === value
        return (
          <Tabs.Trigger
            key={it.value}
            value={it.value}
            className={cn(
              'relative z-0 inline-flex shrink-0 items-center gap-2 text-sm font-medium whitespace-nowrap text-muted transition-colors outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-accent/60 [&_svg]:size-4',
              variant === 'pill' ? 'h-9 rounded-lg px-3.5' : 'h-10 px-3',
              active && 'text-fg',
            )}
          >
            {active &&
              (variant === 'pill' ? (
                <motion.span
                  layoutId={layoutId}
                  aria-hidden
                  className="absolute inset-0 -z-10 rounded-lg border border-line bg-elevated shadow-sm"
                  transition={{ type: 'spring', bounce: 0.16, duration: 0.45 }}
                />
              ) : (
                <motion.span
                  layoutId={layoutId}
                  aria-hidden
                  className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-accent"
                  transition={{ type: 'spring', bounce: 0.16, duration: 0.45 }}
                />
              ))}
            {it.icon}
            {it.label}
          </Tabs.Trigger>
        )
      })}
    </Tabs.List>
  )
}
