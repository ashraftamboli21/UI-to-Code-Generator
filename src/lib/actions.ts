import { toast } from 'sonner'
import type { Template } from '@/data/templates'
import { PRESETS, presetConfig } from './site/presets'
import { createProject } from './store'

/** Creates a project from a gallery template and makes it active. */
export function startFromTemplate(t: Template) {
  const firstWord = t.name.split(' ')[0]
  const brand = t.overrides?.brand ?? (t.category === 'components' ? PRESETS[t.preset].brand : firstWord)
  const id = createProject({
    name: t.name,
    source: 'template',
    templateId: t.id,
    config: presetConfig(t.preset, { accent: t.accent, brand, ...t.overrides }),
    options: { framework: t.framework, styling: t.styling, language: t.framework === 'html' ? 'js' : 'ts', responsive: true, components: true },
    label: `Created from “${t.name}” template`,
    durationMs: 800,
  })
  toast.success(`“${t.name}” is ready`, { description: 'Opened in the playground. Edit with AI or export anytime.' })
  return id
}
