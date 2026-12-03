import { Tooltip } from 'radix-ui'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Kbd } from './misc'

export const TooltipProvider = Tooltip.Provider

export function Tip({
  content,
  children,
  side = 'top',
  kbd,
  className,
  disabled,
}: {
  content: ReactNode
  children: ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
  kbd?: string[]
  className?: string
  disabled?: boolean
}) {
  if (disabled) return <>{children}</>
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            'z-[100] flex max-w-64 items-center gap-2 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs text-fg shadow-xl shadow-black/20 data-[state=closed]:animate-pop-out data-[state=delayed-open]:animate-pop-in data-[state=instant-open]:animate-pop-in',
            className,
          )}
        >
          <span>{content}</span>
          {kbd && (
            <span className="flex gap-0.5">
              {kbd.map((k) => (
                <Kbd key={k}>{k}</Kbd>
              ))}
            </span>
          )}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
