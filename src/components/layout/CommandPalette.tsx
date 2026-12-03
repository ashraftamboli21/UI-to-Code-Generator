import { Command } from 'cmdk'
import { Dialog } from 'radix-ui'
import {
  Code,
  CornerDownLeft,
  Download,
  FolderOpen,
  Home,
  Keyboard,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Play,
  Plus,
  Search,
  Sun,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Kbd } from '@/components/ui/misc'
import { frameworkLabel } from '@/lib/site/types'
import { openUI, setActiveProject, signOut, useStore } from '@/lib/store'
import { useTheme } from '@/lib/theme'
import { modKey } from '@/lib/utils'

const groupCls =
  '[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-subtle [&_[cmdk-group-heading]]:uppercase'

function Item({ icon, children, shortcut, onSelect, value, hint }: { icon: ReactNode; children: ReactNode; shortcut?: string[]; onSelect: () => void; value: string; hint?: string }) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="group flex h-10 cursor-default items-center gap-3 rounded-lg px-2.5 text-sm text-muted select-none data-[selected=true]:bg-surface-2 data-[selected=true]:text-fg [&_svg]:size-4"
    >
      <span className="text-subtle group-data-[selected=true]:text-accent">{icon}</span>
      <span className="flex-1 truncate">{children}</span>
      {hint && <span className="text-xs text-subtle">{hint}</span>}
      {shortcut && (
        <span className="flex gap-0.5">
          {shortcut.map((k) => (
            <Kbd key={k}>{k}</Kbd>
          ))}
        </span>
      )}
    </Command.Item>
  )
}

export function CommandPalette() {
  const open = useStore((s) => s.ui.command)
  const user = useStore((s) => s.user)
  const projects = useStore((s) => s.projects)
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()
  const close = () => openUI('command', false)
  const run = (fn: () => void) => () => {
    close()
    fn()
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => openUI('command', o)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/50 backdrop-blur-[2px] data-[state=closed]:animate-overlay-out data-[state=open]:animate-overlay-in" />
        <Dialog.Content className="fixed top-[12vh] left-1/2 z-[81] w-[min(40rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-elevated shadow-2xl shadow-black/40 outline-none data-[state=closed]:animate-dialog-out data-[state=open]:animate-dialog-in">
          <Dialog.Title className="sr-only">Command menu</Dialog.Title>
          <Dialog.Description className="sr-only">Search pages, actions, templates, and projects.</Dialog.Description>
          <Command loop label="Command menu">
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-4 text-subtle" aria-hidden />
              <Command.Input autoFocus placeholder="Search pages, actions, templates…" className="h-13 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle" />
              <Kbd>Esc</Kbd>
            </div>
            <Command.List className="max-h-[min(60vh,440px)] overflow-y-auto p-2 scrollbar-thin">
              <Command.Empty className="flex flex-col items-center gap-2 py-12 text-center text-sm text-muted">
                <Search className="size-5 text-subtle" />
                No matching commands
              </Command.Empty>
              <Command.Group heading="Actions" className={groupCls}>
                <Item value="new project generate upload" icon={<Plus />} onSelect={run(() => openUI('newProject'))} shortcut={[modKey, 'N']}>
                  New project
                </Item>
                <Item value="open playground workspace editor" icon={<Code />} onSelect={run(() => navigate('/playground'))}>
                  Open playground
                </Item>
                <Item value="export download zip github" icon={<Download />} onSelect={run(() => navigate('/playground?export=1'))} shortcut={[modKey, 'E']}>
                  Export code
                </Item>
                <Item value="toggle theme dark light mode" icon={theme === 'dark' ? <Sun /> : <Moon />} onSelect={run(() => toggleTheme())} shortcut={[modKey, '⇧', 'L']}>
                  Switch to {theme === 'dark' ? 'light' : 'dark'} mode
                </Item>
                <Item value="watch live demo video" icon={<Play />} onSelect={run(() => navigate('/#live-demo'))}>
                  Watch live demo
                </Item>
                <Item value="keyboard shortcuts help" icon={<Keyboard />} onSelect={run(() => openUI('shortcuts'))} shortcut={['?']}>
                  Keyboard shortcuts
                </Item>
                {user ? (
                  <Item value="sign out logout" icon={<LogOut />} onSelect={run(() => (signOut(), toast('Signed out')))}>
                    Sign out
                  </Item>
                ) : (
                  <Item value="sign in login account" icon={<LogIn />} onSelect={run(() => openUI('signIn'))}>
                    Sign in
                  </Item>
                )}
              </Command.Group>
              <Command.Group heading="Navigation" className={groupCls}>
                <Item value="home landing" icon={<Home />} onSelect={run(() => navigate('/'))}>
                  Home
                </Item>
                <Item value="dashboard projects analytics" icon={<LayoutDashboard />} onSelect={run(() => navigate('/dashboard'))}>
                  Dashboard
                </Item>
              </Command.Group>
              <Command.Group heading="Recent projects" className={groupCls}>
                {projects.slice(0, 5).map((p) => (
                  <Item
                    key={p.id}
                    value={`project ${p.name}`}
                    icon={<FolderOpen />}
                    hint={frameworkLabel(p.options.framework)}
                    onSelect={run(() => {
                      setActiveProject(p.id)
                      navigate('/playground')
                    })}
                  >
                    {p.name}
                  </Item>
                ))}
              </Command.Group>
            </Command.List>
            <div className="flex items-center gap-4 border-t border-line px-4 py-2.5 text-[11px] text-subtle">
              <span className="flex items-center gap-1.5">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> navigate
              </span>
              <span className="flex items-center gap-1.5">
                <Kbd>
                  <CornerDownLeft className="size-3" />
                </Kbd>
                select
              </span>
              <span className="ml-auto">Frameshift command menu</span>
            </div>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
