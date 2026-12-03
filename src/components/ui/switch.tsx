import { Switch as RSwitch } from 'radix-ui'
import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  icon,
  className,
}: {
  checked: boolean
  onCheckedChange: (v: boolean) => void
  label: ReactNode
  description?: ReactNode
  icon?: ReactNode
  className?: string
}) {
  const id = useId()
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <label htmlFor={id} className="flex min-w-0 cursor-pointer items-start gap-3">
        {icon && <span className="mt-0.5 text-muted [&_svg]:size-4">{icon}</span>}
        <span className="min-w-0">
          <span className="block text-sm font-medium">{label}</span>
          {description && <span className="block text-xs text-muted">{description}</span>}
        </span>
      </label>
      <RSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-line bg-surface-2 transition-colors data-[state=checked]:border-accent data-[state=checked]:bg-accent"
      >
        <RSwitch.Thumb className="block size-3.5 translate-x-0.5 rounded-full bg-white shadow transition-transform duration-200 data-[state=checked]:translate-x-[18px] dark:bg-zinc-200 dark:data-[state=checked]:bg-white" />
      </RSwitch.Root>
    </div>
  )
}
