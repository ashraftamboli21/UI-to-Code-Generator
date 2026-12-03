import type { Lang } from './highlight'

/**
 * Conservative formatter: normalizes whitespace everywhere and re-indents
 * brace-structured stylesheets. It never rewrites code tokens.
 */
export function formatCode(code: string, lang: Lang): string {
  let lines = code.replace(/\r\n/g, '\n').replace(/\t/g, '  ').split('\n')
  lines = lines.map((l) => l.replace(/\s+$/, ''))

  if (lang === 'css' || lang === 'scss') {
    let depth = 0
    lines = lines.map((raw) => {
      const l = raw.trim()
      if (!l) return ''
      if (l.startsWith('}')) depth = Math.max(0, depth - 1)
      const fixed = l.replace(/^([a-z-]+):(?=\S)(?!.*\{)/, '$1: ').replace(/(\S)\{$/, '$1 {')
      const out = '  '.repeat(depth) + fixed
      const opens = (l.match(/\{/g) ?? []).length
      const closes = (l.match(/\}/g) ?? []).length - (l.startsWith('}') ? 1 : 0)
      depth = Math.max(0, depth + opens - closes)
      return out
    })
  } else {
    lines = lines.map((l) => {
      const indent = l.match(/^ */)![0].length
      if (indent % 2 === 0) return l
      return ' '.repeat(indent + 1) + l.trimStart()
    })
  }

  const collapsed: string[] = []
  for (const l of lines) {
    if (l === '' && collapsed[collapsed.length - 1] === '') continue
    collapsed.push(l)
  }
  while (collapsed.length && collapsed[0] === '') collapsed.shift()
  while (collapsed.length && collapsed[collapsed.length - 1] === '') collapsed.pop()
  return collapsed.join('\n') + '\n'
}
