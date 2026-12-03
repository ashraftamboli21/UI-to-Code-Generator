import { Keyboard } from 'lucide-react'
import { Modal } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/misc'
import { openUI, useStore } from '@/lib/store'
import { modKey } from '@/lib/utils'

const GROUPS: { title: string; items: [string, string[]][] }[] = [
  {
    title: 'General',
    items: [
      ['Command menu', [modKey, 'K']],
      ['Keyboard shortcuts', ['?']],
      ['Toggle light / dark', [modKey, '⇧', 'L']],
      ['New project', [modKey, 'N']],
    ],
  },
  {
    title: 'Workspace',
    items: [
      ['Toggle explorer', [modKey, 'B']],
      ['Cycle Preview / Split / Code', [modKey, '\\']],
      ['Inspect elements', [modKey, 'I']],
      ['Export project', [modKey, 'E']],
    ],
  },
  {
    title: 'Editor',
    items: [
      ['Save', [modKey, 'S']],
      ['Undo / Redo', [modKey, 'Z']],
      ['Redo', [modKey, '⇧', 'Z']],
      ['Format document', [modKey, '⇧', 'F']],
      ['Indent / outdent', ['Tab']],
    ],
  },
  {
    title: 'Upload',
    items: [
      ['Paste image from clipboard', [modKey, 'V']],
      ['Generate code', [modKey, '↵']],
    ],
  },
]

export function ShortcutsDialog() {
  const open = useStore((s) => s.ui.shortcuts)
  return (
    <Modal open={open} onOpenChange={(o) => openUI('shortcuts', o)} title="Keyboard shortcuts" description="Move faster without leaving the keyboard." icon={<Keyboard className="size-4" />} className="max-w-2xl">
      <div className="grid gap-x-8 gap-y-6 px-5 py-5 sm:grid-cols-2">
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h3 className="font-mono text-[11px] tracking-wider text-subtle uppercase">{g.title}</h3>
            <ul className="mt-2 divide-y divide-line/70">
              {g.items.map(([label, keys]) => (
                <li key={label} className="flex items-center justify-between py-2 text-sm">
                  <span className="text-muted">{label}</span>
                  <span className="flex gap-1">
                    {keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  )
}
