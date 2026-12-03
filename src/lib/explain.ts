import type { GenOptions } from './site/types'
import { frameworkLabel, stylingLabel } from './site/types'

export type Explanation = {
  title: string
  summary: string
  points: { line?: number; text: string }[]
  suggestions: string[]
}

function lineOf(content: string, pattern: RegExp) {
  const idx = content.split('\n').findIndex((l) => pattern.test(l))
  return idx === -1 ? undefined : idx + 1
}

/** Produces a structural explanation of a generated file (mocked AI analysis). */
export function explainFile(path: string, content: string, options: GenOptions): Explanation {
  const file = path.split('/').pop() ?? path
  const lines = content.split('\n').length
  const points: Explanation['points'] = []
  const suggestions: string[] = []
  const name = file.replace(/\.(component\.)?(tsx|jsx|ts|js|vue|css|scss|html|json|mjs)$/, '').replace(/\.module$/, '')

  if (/\.(css|scss)$/.test(file)) {
    const rules = (content.match(/\{/g) ?? []).length
    const media = lineOf(content, /@media|@include (sm|md|lg)/)
    points.push({ text: `Defines ${rules} rule blocks scoped to the ${name} markup.` })
    if (media) points.push({ line: media, text: 'Breakpoint overrides start here — layout switches from stacked to multi-column.' })
    const accent = lineOf(content, /--accent|\$accent/)
    if (accent) points.push({ line: accent, text: 'The brand accent is a single variable, so recoloring is a one-line change.' })
    suggestions.push('Extract repeated spacing values into custom properties.')
    return { title: file, summary: `Stylesheet for ${name} (${lines} lines, ${stylingLabel(options.styling)}).`, points, suggestions }
  }
  if (file === 'package.json') {
    const deps = (() => {
      try {
        const json = JSON.parse(content)
        return Object.keys({ ...json.dependencies, ...json.devDependencies })
      } catch {
        return []
      }
    })()
    points.push({ text: `Declares ${deps.length} packages: ${deps.slice(0, 5).join(', ')}${deps.length > 5 ? '…' : ''}.` })
    points.push({ line: lineOf(content, /"scripts"/), text: 'Scripts for local development, production builds, and previews.' })
    return { title: file, summary: `Project manifest for a ${frameworkLabel(options.framework)} app.`, points, suggestions: ['Pin exact versions before shipping to production.'] }
  }

  const dataLine = lineOf(content, /^(const|\s+)\w+(: \w+\[\])? = \[/)
  const mapLine = lineOf(content, /\.map\(|v-for=|@for \(/)
  const stateLine = lineOf(content, /useState|ref\(false\)|= false$/)
  const exportLine = lineOf(content, /export default function|export class|<template>/)
  const typeLine = lineOf(content, /^type \w+ = \{/)

  if (typeLine) points.push({ line: typeLine, text: 'Typed data model keeps the markup and content in sync.' })
  if (dataLine) points.push({ line: dataLine, text: 'Content lives in a plain array, separate from layout — easy to swap for API data.' })
  if (exportLine) points.push({ line: exportLine, text: `Entry point of the ${name} component.` })
  if (stateLine) points.push({ line: stateLine, text: 'Local state drives the mobile menu toggle.' })
  if (mapLine) points.push({ line: mapLine, text: 'Repeated items render from data with a stable key.' })
  if (/aria-/.test(content)) points.push({ line: lineOf(content, /aria-/), text: 'ARIA attributes describe interactive controls to assistive technology.' })
  if (options.styling === 'tailwind') points.push({ text: 'Styled with Tailwind utilities; breakpoints use sm:, md:, and lg: prefixes.' })

  if (!/aria-/.test(content) && /<button|<a /.test(content)) suggestions.push('Add accessible labels and visible focus states to interactive elements.')
  if (!/md:|@media|@include md/.test(content) && options.styling === 'tailwind') suggestions.push('No breakpoint classes found — consider improving mobile responsiveness.')
  if (options.language === 'js' && options.framework !== 'html') suggestions.push('Convert to TypeScript for safer refactors.')
  if (suggestions.length === 0) suggestions.push('Looks production-ready. Consider adding unit tests for interactive states.')

  return {
    title: file,
    summary: `${name} is a ${frameworkLabel(options.framework)} ${options.framework === 'html' ? 'document' : 'component'} (${lines} lines).`,
    points: points.slice(0, 6),
    suggestions: suggestions.slice(0, 3),
  }
}
