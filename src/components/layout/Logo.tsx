import { motion, useReducedMotion } from 'motion/react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

const spring = { type: 'spring' as const, stiffness: 320, damping: 20 }

/**
 * Frameshift brand mark: two shifted UI frames with a code chevron.
 * Animates subtly on mount and shifts apart on hover.
 */
export function LogoMark({ className }: { className?: string }) {
  const reduce = useReducedMotion()
  return (
    <span
      className={cn(
        'relative inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[linear-gradient(135deg,#a78bfa_0%,#7c3aed_50%,#4f46e5_100%)] shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_6px_18px_-6px_rgb(124_58_237/0.8)]',
        className,
      )}
    >
      <svg viewBox="0 0 32 32" className="size-full" aria-hidden>
        <motion.rect
          x="13"
          y="6.5"
          width="12.5"
          height="12.5"
          rx="3.2"
          fill="white"
          fillOpacity={0.24}
          stroke="white"
          strokeOpacity={0.72}
          strokeWidth={1.5}
          initial={reduce ? false : { x: -2, y: 2, opacity: 0 }}
          variants={{ rest: { x: 0, y: 0, opacity: 1 }, hover: { x: 1.2, y: -1.2, opacity: 1 } }}
          transition={spring}
        />
        <motion.g
          initial={reduce ? false : { x: 2, y: -2, opacity: 0 }}
          variants={{ rest: { x: 0, y: 0, opacity: 1 }, hover: { x: -1.2, y: 1.2, opacity: 1 } }}
          transition={spring}
        >
          <rect x="6.5" y="13" width="12.5" height="12.5" rx="3.2" fill="white" />
          <path
            d="M11.3 16.4 L14.7 19.25 L11.3 22.1"
            fill="none"
            stroke="#6d28d9"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </motion.g>
      </svg>
    </span>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn('group/logo rounded-lg outline-offset-4', className)} aria-label="Frameshift home">
      <motion.span initial="rest" animate="rest" whileHover="hover" className="flex items-center gap-2.5">
        <LogoMark />
        <span className="text-[15px] font-semibold tracking-tight">
          Frame<span className="text-muted transition-colors group-hover/logo:text-fg">shift</span>
        </span>
      </motion.span>
    </Link>
  )
}
