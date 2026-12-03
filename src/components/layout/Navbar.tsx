import { NavigationMenu } from 'radix-ui'
import { AnimatePresence, motion } from 'motion/react'
import {
  ChevronDown,
  Code,
  Command as CommandIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  Workflow,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/dialog'
import { Menu as DropMenu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from '@/components/ui/dropdown'
import { Magnetic } from '@/components/ui/effects'
import { Kbd } from '@/components/ui/misc'
import { Tip } from '@/components/ui/tooltip'
import { openUI, signOut, useStore } from '@/lib/store'
import { useTheme } from '@/lib/theme'
import { cn, modKey } from '@/lib/utils'
import { Logo } from './Logo'

type MenuLink = { title: string; description: string; to: string; icon: ReactNode }

type NavItem = { label: string; to: string; menu?: { links: MenuLink[]; footer: { label: string; to: string } } }

const NAV: NavItem[] = [
  { label: 'Home', to: '/' },
  { label: 'Playground', to: '/playground' },
]

function isActive(item: NavItem, pathname: string, hash: string) {
  if (item.to.includes('#')) return pathname === '/' && hash === item.to.slice(1)
  if (item.to === '/') return pathname === '/' && !hash
  return pathname.startsWith(item.to)
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useTheme()
  return (
    <Tip content={theme === 'dark' ? 'Light mode' : 'Dark mode'} kbd={[modKey, '⇧', 'L']}>
      <Button
        variant="ghost"
        size="icon-sm"
        className={cn('relative overflow-hidden', className)}
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        onClick={(e) => toggleTheme({ x: e.clientX, y: e.clientY })}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={theme}
            initial={{ y: 14, rotate: -60, opacity: 0 }}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            exit={{ y: -14, rotate: 60, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 26 }}
            className="flex"
          >
            {theme === 'dark' ? <Moon className="size-4" /> : <Sun className="size-4" />}
          </motion.span>
        </AnimatePresence>
      </Button>
    </Tip>
  )
}

function UserMenu() {
  const user = useStore((s) => s.user)
  const navigate = useNavigate()
  if (!user) {
    return (
      <Button variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={() => openUI('signIn')}>
        Sign In
      </Button>
    )
  }
  const initials = user.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
  return (
    <DropMenu>
      <MenuTrigger asChild>
        <button
          className="flex size-8 items-center justify-center rounded-full bg-[linear-gradient(135deg,#a78bfa,#6366f1)] text-xs font-semibold text-white ring-2 ring-bg outline-offset-2 transition hover:brightness-110"
          aria-label="Account menu"
        >
          {initials.toUpperCase()}
        </button>
      </MenuTrigger>
      <MenuContent className="w-60">
        <div className="px-2 py-2">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted">{user.email}</p>
        </div>
        <MenuSeparator />
        <MenuItem icon={<LayoutDashboard />} onSelect={() => navigate('/dashboard')}>
          Dashboard
        </MenuItem>
        <MenuItem icon={<Code />} onSelect={() => navigate('/playground')}>
          Playground
        </MenuItem>
        <MenuItem icon={<CommandIcon />} shortcut={`${modKey}K`} onSelect={() => openUI('command')}>
          Command menu
        </MenuItem>
        <MenuSeparator />
        <MenuItem
          icon={<LogOut />}
          onSelect={() => {
            signOut()
            toast('Signed out', { description: 'Your projects stay saved on this device.' })
          }}
        >
          Sign out
        </MenuItem>
      </MenuContent>
    </DropMenu>
  )
}

export function Navbar() {
  const { pathname, hash } = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [hovered, setHovered] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const user = useStore((s) => s.user)
  const compact = pathname.startsWith('/playground')

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => setMobileOpen(false), [pathname, hash])

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b transition-[background-color,border-color,backdrop-filter] duration-300',
        scrolled || compact ? 'border-line/80 bg-bg/75 backdrop-blur-xl backdrop-saturate-150' : 'border-transparent bg-transparent',
      )}
    >
      <div className={cn('mx-auto flex h-16 items-center gap-4 px-4 sm:px-6', compact ? 'max-w-none' : 'max-w-7xl')}>
        <Logo className="mr-2" />

        <NavigationMenu.Root delayDuration={80} className="relative hidden lg:block" onMouseLeave={() => setHovered(null)}>
          <NavigationMenu.List className="flex items-center gap-0.5">
            {NAV.map((item) => {
              const active = isActive(item, pathname, hash)
              const base = cn(
                'relative z-0 flex h-8 items-center gap-1 rounded-lg px-3 text-[13.5px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
                active ? 'text-fg' : 'text-muted hover:text-fg data-[state=open]:text-fg',
              )
              const pill = hovered === item.label && (
                <motion.span
                  layoutId="nav-hover"
                  aria-hidden
                  className="absolute inset-0 -z-10 rounded-lg bg-surface-2"
                  transition={{ type: 'spring', bounce: 0.15, duration: 0.38 }}
                />
              )
              const dot = active && (
                <motion.span layoutId="nav-active" aria-hidden className="absolute -bottom-[13px] left-1/2 h-[2px] w-5 -translate-x-1/2 rounded-full bg-accent" />
              )
              return (
                <NavigationMenu.Item key={item.label} className="relative" onMouseEnter={() => setHovered(item.label)}>
                  {item.menu ? (
                    <>
                      <NavigationMenu.Trigger className={cn(base, 'group/trigger')}>
                        {pill}
                        {dot}
                        {item.label}
                        <ChevronDown aria-hidden className="size-3.5 opacity-60 transition-transform duration-200 group-data-[state=open]/trigger:rotate-180" />
                      </NavigationMenu.Trigger>
                      <NavigationMenu.Content className="absolute top-full left-1/2 mt-2.5 w-[34rem] -translate-x-1/2 rounded-2xl border border-line bg-elevated/95 p-2 shadow-2xl shadow-black/30 backdrop-blur-xl data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in">
                        <ul className="grid grid-cols-2 gap-1">
                          {item.menu.links.map((l) => (
                            <li key={l.title}>
                              <NavigationMenu.Link asChild>
                                <Link to={l.to} className="group/link flex gap-3 rounded-xl p-3 transition-colors outline-none hover:bg-surface-2 focus-visible:bg-surface-2">
                                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-accent transition-colors group-hover/link:border-accent/40 [&_svg]:size-4">
                                    {l.icon}
                                  </span>
                                  <span>
                                    <span className="block text-[13.5px] font-medium text-fg">{l.title}</span>
                                    <span className="mt-0.5 block text-xs leading-snug text-muted">{l.description}</span>
                                  </span>
                                </Link>
                              </NavigationMenu.Link>
                            </li>
                          ))}
                        </ul>
                        <NavigationMenu.Link asChild>
                          <Link
                            to={item.menu.footer.to}
                            className="mt-1 flex items-center justify-between rounded-xl border border-line bg-surface/60 px-3 py-2.5 text-xs text-muted transition-colors hover:text-fg"
                          >
                            {item.menu.footer.label}
                            <span aria-hidden>→</span>
                          </Link>
                        </NavigationMenu.Link>
                      </NavigationMenu.Content>
                    </>
                  ) : (
                    <NavigationMenu.Link asChild active={active}>
                      <NavLink to={item.to} className={base}>
                        {pill}
                        {dot}
                        {item.label}
                      </NavLink>
                    </NavigationMenu.Link>
                  )}
                </NavigationMenu.Item>
              )
            })}
          </NavigationMenu.List>
        </NavigationMenu.Root>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            onClick={() => openUI('command')}
            className="hidden h-8 items-center gap-2 rounded-lg border border-line bg-surface-2/60 pr-1.5 pl-2.5 text-xs text-muted transition-colors hover:border-line-strong hover:text-fg md:flex"
          >
            <Search className="size-3.5" />
            <span className="pr-6">Search…</span>
            <Kbd>{modKey}K</Kbd>
          </button>
          <ThemeToggle />
          <UserMenu />
          <Magnetic className="hidden sm:inline-flex">
            <Button asChild variant="primary" size="sm" className="gap-1.5">
              <Link to={user ? '/dashboard' : '/#studio'}>{user ? 'Dashboard' : 'Get Started'}</Link>
            </Button>
          </Magnetic>
          <Button variant="ghost" size="icon-sm" className="lg:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
            <Menu className="size-4.5" />
          </Button>
        </div>
      </div>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen} title="Navigation">
        <div className="flex h-16 items-center border-b border-line px-5">
          <Logo />
        </div>
        <nav className="flex-1 overflow-y-auto p-3" aria-label="Mobile">
          {[...NAV, { label: 'Dashboard', to: '/dashboard' }].map((item) => (
            <Link
              key={item.label}
              to={item.to}
              className={cn(
                'flex items-center justify-between rounded-xl px-3 py-3 text-[15px] font-medium transition-colors hover:bg-surface-2',
                isActive(item, pathname, hash) ? 'text-fg' : 'text-muted',
              )}
            >
              {item.label}
              {isActive(item, pathname, hash) && <span className="size-1.5 rounded-full bg-accent" />}
            </Link>
          ))}
        </nav>
        <div className="grid gap-2 border-t border-line p-4">
          {!user && (
            <Button variant="secondary" onClick={() => openUI('signIn')}>
              Sign In
            </Button>
          )}
          <Button asChild variant="primary">
            <Link to="/#studio">
              <Workflow className="size-4" />
              Get Started
            </Link>
          </Button>
        </div>
      </Sheet>
    </header>
  )
}
