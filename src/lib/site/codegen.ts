import { buildSpec, walk, type DataSet, type SNode, type Section, type Spec } from './spec'
import { BREAKPOINTS, exportTw, promoteResponsive, twToCss, type CssBlock, type ColorMode } from './tw'
import { ACCENTS, normalizeOptions, type GenOptions, type SiteConfig } from './types'

export type FileMap = Record<string, string>
export type SourceMap = Record<string, { path: string; line: number }>
export type CodegenResult = {
  files: FileMap
  sourceMap: SourceMap
  entry: string
  componentFiles: Record<string, string>
  options: GenOptions
}

type Ctx = {
  o: GenOptions
  c: SiteConfig
  spec: Spec
  map: SourceMap
  files: FileMap
  componentFiles: Record<string, string>
  entry: string
}

const VOID = new Set(['input', 'img', 'br', 'hr'])
const COMPONENT_TAG = '__component'

const camel = (s: string) => s.replace(/-+([a-z0-9])/g, (_, ch: string) => ch.toUpperCase())
const pascal = (s: string) => {
  const c = camel(s)
  return c.charAt(0).toUpperCase() + c.slice(1)
}
const kebab = (s: string) =>
  s
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
const quote = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

class Out {
  lines: string[] = []
  constructor(
    public path: string,
    private map: SourceMap,
  ) {}
  push(depth: number, text: string) {
    this.lines.push(text ? '  '.repeat(depth) + text : '')
  }
  blank() {
    if (this.lines.length && this.lines[this.lines.length - 1] !== '') this.lines.push('')
  }
  mark(name?: string) {
    if (name && !this.map[name]) this.map[name] = { path: this.path, line: this.lines.length + 1 }
  }
  toString() {
    while (this.lines.length && this.lines[this.lines.length - 1] === '') this.lines.pop()
    return this.lines.join('\n') + '\n'
  }
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function tw(ctx: Ctx, classes?: string) {
  return exportTw(classes ?? '', ctx.o.responsive, ctx.c.accent)
}

function cssTw(ctx: Ctx, classes: string) {
  return ctx.o.responsive ? classes : promoteResponsive(classes)
}

function uniqueData(sections: Section[]) {
  const seen = new Map<string, DataSet>()
  sections.forEach((s) => s.data.forEach((d) => !seen.has(d.name) && seen.set(d.name, d)))
  return [...seen.values()]
}

function collectIcons(sections: Section[], extra: SNode[] = []) {
  const icons = new Set<string>()
  for (const root of [...sections.map((s) => s.root), ...extra]) walk(root, (n) => n.icon && icons.add(n.icon))
  for (const ds of uniqueData(sections)) {
    for (const [field, type] of Object.entries(ds.fields)) {
      if (type === 'icon') ds.items.forEach((item) => icons.add(String(item[field])))
    }
  }
  return [...icons].sort()
}

function splitInterp(text: string) {
  const parts: { expr: boolean; v: string }[] = []
  const re = /\{([^}]+)\}/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push({ expr: false, v: text.slice(last, m.index) })
    parts.push({ expr: true, v: m[1] })
    last = m.index + m[0].length
  }
  if (last < text.length) parts.push({ expr: false, v: text.slice(last) })
  return parts
}

function tsType(type: string, framework: GenOptions['framework']) {
  if (type === 'icon') return framework === 'vue' ? 'Component' : framework === 'angular' ? 'string' : 'LucideIcon'
  return type
}

function serializeValue(value: unknown, type: string, iconMode: 'ident' | 'kebab'): string {
  if (type === 'icon') return iconMode === 'ident' ? String(value) : quote(kebab(String(value)))
  if (Array.isArray(value)) return `[${value.map((v) => quote(String(v))).join(', ')}]`
  if (typeof value === 'boolean') return String(value)
  return quote(String(value))
}

function dataLines(ds: DataSet, ctx: Ctx, opts: { decl: 'const' | 'field'; depth: number; iconMode: 'ident' | 'kebab' }) {
  const ts = ctx.o.language === 'ts'
  const lines: string[] = []
  const ind = '  '.repeat(opts.depth)
  const head = opts.decl === 'const' ? `const ${ds.name}${ts ? `: ${ds.type}[]` : ''} = [` : `${ds.name}: ${ds.type}[] = [`
  lines.push(ind + head)
  for (const item of ds.items) {
    const fields = Object.entries(ds.fields).map(([k, t]) => `${k}: ${serializeValue(item[k], t, opts.iconMode)}`)
    const oneLine = `{ ${fields.join(', ')} },`
    if (oneLine.length + ind.length + 2 <= 100) lines.push(`${ind}  ${oneLine}`)
    else {
      lines.push(`${ind}  {`)
      fields.forEach((f) => lines.push(`${ind}    ${f},`))
      lines.push(`${ind}  },`)
    }
  }
  lines.push(ind + ']')
  return lines
}

function typeLines(ds: DataSet, framework: GenOptions['framework']) {
  return [`type ${ds.type} = {`, ...Object.entries(ds.fields).map(([k, t]) => `  ${k}: ${tsType(t, framework)}`), '}']
}

// ---------------------------------------------------------------------------
// Stylesheets
// ---------------------------------------------------------------------------

type Rule = { name: string; block: CssBlock; on?: { name: string; block: CssBlock }; off?: { name: string; block: CssBlock } }

function collectRules(ctx: Ctx, roots: SNode[], mode: ColorMode) {
  const rules: Rule[] = []
  const seen = new Set<string>()
  for (const root of roots) {
    walk(root, (n) => {
      if (!n.name || n.tag === 'icon' || seen.has(n.name)) return
      seen.add(n.name)
      const rule: Rule = { name: n.name, block: twToCss(cssTw(ctx, n.tw ?? ''), mode) }
      if (n.cond) {
        rule.on = { name: `${n.name}--${n.cond.key}`, block: twToCss(cssTw(ctx, n.cond.tw), mode) }
        rule.off = { name: `${n.name}--default`, block: twToCss(cssTw(ctx, n.cond.else), mode) }
      }
      rules.push(rule)
    })
  }
  return rules
}

function declLines(decls: [string, string][], depth: number) {
  return decls.map(([p, v]) => `${'  '.repeat(depth)}${p}: ${v};`)
}

const PSEUDO: [keyof CssBlock, string][] = [
  ['hover', ':hover'],
  ['focus', ':focus'],
  ['focusVisible', ':focus-visible'],
]
const MEDIA: ('sm' | 'md' | 'lg')[] = ['sm', 'md', 'lg']

/** Body of a nested block (SCSS / styled-components): declarations, pseudo states, media. */
function nestedBody(block: CssBlock, depth: number, media: 'mixin' | 'query') {
  const lines = declLines(block.base, depth)
  const ind = '  '.repeat(depth)
  for (const [key, pseudo] of PSEUDO) {
    if (!block[key].length) continue
    lines.push('', `${ind}&${pseudo} {`, ...declLines(block[key], depth + 1), `${ind}}`)
  }
  for (const bp of MEDIA) {
    if (!block[bp].length) continue
    const open = media === 'mixin' ? `@include ${bp} {` : `@media (min-width: ${BREAKPOINTS[bp]}) {`
    lines.push('', `${ind}${open}`, ...declLines(block[bp], depth + 1), `${ind}}`)
  }
  return lines
}

function renderRules(rules: Rule[], scss: boolean, selector: (name: string) => string) {
  const out: string[] = []
  const flat = rules.flatMap((r) => [{ name: r.name, block: r.block }, ...(r.off ? [r.off] : []), ...(r.on ? [r.on] : [])])
  if (scss) {
    for (const r of flat) {
      const body = nestedBody(r.block, 1, 'mixin')
      if (!body.length) continue
      out.push(`${selector(r.name)} {`, ...body, '}', '')
    }
    return out.join('\n').trimEnd()
  }
  for (const r of flat) {
    if (r.block.base.length) out.push(`${selector(r.name)} {`, ...declLines(r.block.base, 1), '}', '')
    for (const [key, pseudo] of PSEUDO) {
      if (r.block[key].length) out.push(`${selector(r.name)}${pseudo} {`, ...declLines(r.block[key], 1), '}', '')
    }
  }
  for (const bp of MEDIA) {
    const inner = flat.filter((r) => r.block[bp].length)
    if (!inner.length) continue
    out.push(`@media (min-width: ${BREAKPOINTS[bp]}) {`)
    inner.forEach((r, i) => {
      if (i) out.push('')
      out.push(`  ${selector(r.name)} {`, ...declLines(r.block[bp], 2), '  }')
    })
    out.push('}', '')
  }
  return out.join('\n').trimEnd()
}

const FONT_IMPORT = "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');"

function keyframes(depth = 0) {
  const i = '  '.repeat(depth)
  return [`${i}@keyframes fade-up {`, `${i}  from {`, `${i}    opacity: 0;`, `${i}    transform: translateY(16px);`, `${i}  }`, `${i}}`]
}

function tailwindGlobal(ctx: Ctx, withFont = true) {
  const lines = [...(withFont ? [FONT_IMPORT] : []), "@import 'tailwindcss';", '', '@theme {', "  --font-sans: 'Inter', ui-sans-serif, system-ui, sans-serif;"]
  if (ctx.c.animations) lines.push('  --animate-fade-up: fade-up 0.6s ease-out both;', '', ...keyframes(1))
  lines.push('}')
  return lines.join('\n') + '\n'
}

function resetLines(accentDecl: string) {
  return [
    ':root {',
    `  --accent: ${accentDecl};`,
    '}',
    '',
    '*,',
    '*::before,',
    '*::after {',
    '  box-sizing: border-box;',
    '}',
    '',
    'body {',
    '  margin: 0;',
    '}',
    '',
    'h1,',
    'h2,',
    'h3,',
    'p,',
    'ul {',
    '  margin: 0;',
    '  padding: 0;',
    '}',
    '',
    'ul {',
    '  list-style: none;',
    '}',
    '',
    'a {',
    '  color: inherit;',
    '  text-decoration: none;',
    '}',
    '',
    'button,',
    'input {',
    '  font: inherit;',
    '}',
  ]
}

function plainGlobal(ctx: Ctx, opts: { scss: boolean; usePath?: string; rules?: Rule[] }) {
  const hex = ACCENTS[ctx.c.accent].hex
  const lines = [FONT_IMPORT]
  if (opts.scss && opts.usePath) lines.push(`@use '${opts.usePath}' as *;`)
  lines.push('', ...resetLines(opts.scss ? '#{$accent}' : hex))
  if (ctx.c.animations) lines.push('', ...keyframes())
  if (opts.rules?.length) lines.push('', renderRules(opts.rules, opts.scss, (n) => `.${n}`))
  return lines.join('\n') + '\n'
}

function scssVariables(ctx: Ctx) {
  const lines = [`$accent: ${ACCENTS[ctx.c.accent].hex};`]
  for (const bp of MEDIA) {
    lines.push('', `@mixin ${bp} {`, `  @media (min-width: ${BREAKPOINTS[bp]}) {`, '    @content;', '  }', '}')
  }
  return lines.join('\n') + '\n'
}

// ---------------------------------------------------------------------------
// JSX (React / Next.js)
// ---------------------------------------------------------------------------

function jsxAttrs(node: SNode, ctx: Ctx) {
  const { o } = ctx
  const parts: string[] = []
  if (o.styling === 'tailwind') {
    const base = tw(ctx, node.tw)
    if (node.cond) {
      parts.push(`className={\`${base} \${${node.cond.when} ? ${quote(tw(ctx, node.cond.tw))} : ${quote(tw(ctx, node.cond.else))}}\`}`)
    } else if (base) parts.push(`className="${base}"`)
  } else if ((o.styling === 'css' || o.styling === 'scss') && node.name) {
    const s = `styles.${camel(node.name)}`
    if (node.cond) {
      const on = `styles.${camel(`${node.name}--${node.cond.key}`)}`
      const off = `styles.${camel(`${node.name}--default`)}`
      parts.push(`className={\`\${${s}} \${${node.cond.when} ? ${on} : ${off}}\`}`)
    } else parts.push(`className={${s}}`)
  } else if (o.styling === 'styled' && node.cond) {
    parts.push(`$${node.cond.key}={${node.cond.when}}`)
  }
  if (node.each) parts.push(`key={${node.each.key}}`)
  for (const [k, v] of Object.entries(node.attrs ?? {})) {
    const name = k === 'for' ? 'htmlFor' : k === 'autocomplete' ? 'autoComplete' : k
    const whole = v.match(/^\{([^}]+)\}$/)
    if (whole) parts.push(`${name}={${whole[1]}}`)
    else if (k === 'required') parts.push('required')
    else if (v.includes('{')) parts.push(`${name}={\`${v.replace(/\{/g, '${')}\`}`)
    else parts.push(`${name}="${v}"`)
  }
  if (node.action) parts.push(`onClick={() => set${pascal(node.action)}((open) => !open)}`)
  return parts.length ? ' ' + parts.join(' ') : ''
}

function jsxIcon(node: SNode, ctx: Ctx) {
  const comp = node.icon ?? node.dynIcon!
  const cls = ctx.o.styling === 'tailwind' ? ` className="${tw(ctx, node.tw)}"` : ` size={${node.size ?? 16}}`
  const aria = node.attrs?.['aria-hidden'] ? ' aria-hidden="true"' : ''
  return `<${comp}${cls}${aria} />`
}

function emitJsx(node: SNode, depth: number, out: Out, ctx: Ctx) {
  if (node.each) {
    out.push(depth, `{${node.each.items}.map((${node.each.as}) => (`)
    emitJsxEl(node, depth + 1, out, ctx)
    out.push(depth, '))}')
    return
  }
  if (node.show) {
    out.push(depth, `{${node.show} && (`)
    emitJsxEl(node, depth + 1, out, ctx)
    out.push(depth, ')}')
    return
  }
  emitJsxEl(node, depth, out, ctx)
}

function emitJsxEl(node: SNode, depth: number, out: Out, ctx: Ctx) {
  if (node.tag === COMPONENT_TAG) return out.push(depth, `<${node.name} />`)
  if (node.tag === 'icon') return out.push(depth, jsxIcon(node, ctx))
  const tag = ctx.o.styling === 'styled' && node.name ? pascal(node.name) : node.tag
  out.mark(node.name)
  const attrs = jsxAttrs(node, ctx)
  if (VOID.has(node.tag)) return out.push(depth, `<${tag}${attrs} />`)
  const kids = node.children ?? []
  const inline = kids.every((k) => typeof k === 'string') && kids.join('').length <= 64
  if (inline) return out.push(depth, `<${tag}${attrs}>${kids.join('')}</${tag}>`)
  out.push(depth, `<${tag}${attrs}>`)
  for (const k of kids) {
    if (typeof k === 'string') out.push(depth + 1, k)
    else emitJsx(k, depth + 1, out, ctx)
  }
  out.push(depth, `</${tag}>`)
}

function styledDefs(ctx: Ctx, roots: SNode[]) {
  const ts = ctx.o.language === 'ts'
  const lines: string[] = []
  const seen = new Set<string>()
  for (const root of roots) {
    walk(root, (n) => {
      if (!n.name || n.tag === 'icon' || n.tag === COMPONENT_TAG || seen.has(n.name)) return
      seen.add(n.name)
      const generic = n.cond && ts ? `<{ $${n.cond.key}?: boolean }>` : ''
      lines.push(`const ${pascal(n.name)} = styled.${n.tag}${generic}\``)
      lines.push(...nestedBody(twToCss(cssTw(ctx, n.tw ?? ''), 'css'), 1, 'query'))
      if (n.cond) {
        const key = '$' + n.cond.key
        lines.push('', '  ${({ ' + key + ' }) =>', '    ' + key)
        lines.push('      ? css`', ...nestedBody(twToCss(cssTw(ctx, n.cond.tw), 'css'), 4, 'query'), '        `')
        lines.push('      : css`', ...nestedBody(twToCss(cssTw(ctx, n.cond.else), 'css'), 4, 'query'), '        `}')
      }
      lines.push('`', '')
    })
  }
  return lines
}

type ReactFileOpts = {
  path: string
  fnName: string
  sections: Section[]
  shell?: SNode
  children?: { name: string; from: string }[]
  cssImport?: string
}

function reactFile(ctx: Ctx, f: ReactFileOpts) {
  const { o } = ctx
  const ts = o.language === 'ts'
  const out = new Out(f.path, ctx.map)
  const data = uniqueData(f.sections)
  const states = [...new Set(f.sections.flatMap((s) => s.state))]
  const roots = f.sections.map((s) => s.root)
  const icons = collectIcons(f.sections)
  const styled = o.styling === 'styled'
  const markupRoot: SNode | undefined = f.shell
    ? { ...f.shell, children: f.children ? f.children.map((c) => ({ tag: COMPONENT_TAG, name: c.name })) : roots }
    : roots[0]
  const styledRoots = markupRoot ? [markupRoot] : []
  const hasCond = styledRoots.some((r) => {
    let found = false
    walk(r, (n) => (found ||= !!n.cond))
    return found
  })

  if (o.framework === 'next' && (states.length || (styled && styledRoots.length))) out.push(0, "'use client'"), out.blank()
  if (states.length) out.push(0, "import { useState } from 'react'")
  if (icons.length) out.push(0, `import { ${icons.join(', ')} } from 'lucide-react'`)
  if (ts && data.some((d) => Object.values(d.fields).includes('icon'))) out.push(0, "import type { LucideIcon } from 'lucide-react'")
  if (styled && markupRoot) out.push(0, `import styled${hasCond ? ', { css }' : ''} from 'styled-components'`)
  if (f.cssImport) out.push(0, `import styles from '${f.cssImport}'`)
  f.children?.forEach((c) => out.push(0, `import ${c.name} from '${c.from}'`))
  out.blank()
  if (ts) data.forEach((d) => (typeLines(d, o.framework).forEach((l) => out.push(0, l)), out.blank()))
  data.forEach((d) => (dataLines(d, ctx, { decl: 'const', depth: 0, iconMode: 'ident' }).forEach((l) => out.push(0, l)), out.blank()))
  if (styled) styledDefs(ctx, styledRoots).forEach((l) => out.push(0, l))
  out.blank()
  out.push(0, `export default function ${f.fnName}() {`)
  states.forEach((s) => out.push(1, `const [${s}, set${pascal(s)}] = useState(false)`))
  if (states.length) out.blank()
  out.push(1, 'return (')
  if (markupRoot) emitJsx(markupRoot, 2, out, ctx)
  out.push(1, ')')
  out.push(0, '}')
  return out.toString()
}

function cssModule(ctx: Ctx, sections: Section[], scss: boolean, usePath: string) {
  const rules = collectRules(ctx, sections.map((s) => s.root), scss ? 'scss' : 'css')
  const body = renderRules(rules, scss, (n) => `.${camel(n)}`)
  return (scss ? `@use '${usePath}' as *;\n\n` : '') + body + '\n'
}

function pkg(name: string, deps: Record<string, string>, devDeps: Record<string, string>, scripts: Record<string, string>) {
  const sort = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)))
  return (
    JSON.stringify(
      { name, private: true, version: '0.1.0', type: 'module', scripts, dependencies: sort(deps), devDependencies: sort(devDeps) },
      null,
      2,
    ) + '\n'
  )
}

function projectSlug(ctx: Ctx) {
  return ctx.c.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'app'
}

function genReact(ctx: Ctx) {
  const { o, spec } = ctx
  const next = o.framework === 'next'
  const ts = o.language === 'ts'
  const x = ts ? 'tsx' : 'jsx'
  const sx = ts ? 'ts' : 'js'
  const tailwind = o.styling === 'tailwind'
  const scss = o.styling === 'scss'
  const modules = o.styling === 'css' || scss
  const styled = o.styling === 'styled'
  const cssExt = scss ? 'scss' : 'css'
  const compDir = next ? 'components' : 'src/components'
  const stylesDir = next ? 'styles' : 'src/styles'
  const appPath = next ? `app/page.${x}` : `src/App.${x}`
  const globalPath = next ? `app/globals.${cssExt}` : `src/index.${cssExt}`
  const shellRules = collectRules(ctx, [spec.shell], scss ? 'scss' : 'css')
  const shell: SNode = modules ? { ...spec.shell, name: undefined, attrs: { className: spec.shell.name! } } : spec.shell

  // package.json
  const deps: Record<string, string> = { 'lucide-react': '^0.511.0', react: '^19.1.0', 'react-dom': '^19.1.0' }
  const dev: Record<string, string> = {}
  if (next) deps.next = '^15.3.3'
  else Object.assign(dev, { '@vitejs/plugin-react': '^4.5.0', vite: '^6.3.5' })
  if (tailwind) Object.assign(dev, { tailwindcss: '^4.1.8', [next ? '@tailwindcss/postcss' : '@tailwindcss/vite']: '^4.1.8' })
  if (scss) dev.sass = '^1.89.0'
  if (styled) deps['styled-components'] = '^6.1.18'
  if (ts) Object.assign(dev, { typescript: '^5.8.3', '@types/react': '^19.1.6', '@types/react-dom': '^19.1.5', ...(next ? { '@types/node': '^22.15.0' } : {}) })
  ctx.files['package.json'] = pkg(
    projectSlug(ctx),
    deps,
    dev,
    next ? { dev: 'next dev', build: 'next build', start: 'next start' } : { dev: 'vite', build: 'vite build', preview: 'vite preview' },
  )

  if (next) {
    ctx.files[`next.config.${ts ? 'ts' : 'mjs'}`] = ts
      ? "import type { NextConfig } from 'next'\n\nconst nextConfig: NextConfig = {}\n\nexport default nextConfig\n"
      : '/** @type {import(\'next\').NextConfig} */\nconst nextConfig = {}\n\nexport default nextConfig\n'
    if (tailwind) ctx.files['postcss.config.mjs'] = "export default {\n  plugins: {\n    '@tailwindcss/postcss': {},\n  },\n}\n"
    const layout = [
      ...(ts ? ["import type { Metadata } from 'next'"] : []),
      ...(styled ? [] : [`import './globals.${cssExt}'`]),
      ...(styled ? ["import GlobalStyle from '../styles/GlobalStyle'"] : []),
      '',
      `export const metadata${ts ? ': Metadata' : ''} = {`,
      `  title: ${quote(ctx.c.brand)},`,
      `  description: ${quote(ctx.c.subheadline)},`,
      '}',
      '',
      `export default function RootLayout({ children }${ts ? ': { children: React.ReactNode }' : ''}) {`,
      '  return (',
      '    <html lang="en">',
      '      <body>',
      ...(styled ? ['        <GlobalStyle />'] : []),
      '        {children}',
      '      </body>',
      '    </html>',
      '  )',
      '}',
    ]
    ctx.files[`app/layout.${x}`] = layout.join('\n') + '\n'
  } else {
    ctx.files['index.html'] = [
      '<!doctype html>',
      '<html lang="en">',
      '  <head>',
      '    <meta charset="UTF-8" />',
      '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
      `    <title>${escapeHtml(ctx.c.brand)}</title>`,
      '  </head>',
      '  <body>',
      '    <div id="root"></div>',
      `    <script type="module" src="/src/main.${x}"></script>`,
      '  </body>',
      '</html>',
      '',
    ].join('\n')
    ctx.files[`vite.config.${sx}`] = [
      "import { defineConfig } from 'vite'",
      "import react from '@vitejs/plugin-react'",
      ...(tailwind ? ["import tailwindcss from '@tailwindcss/vite'"] : []),
      '',
      'export default defineConfig({',
      `  plugins: [react()${tailwind ? ', tailwindcss()' : ''}],`,
      '})',
      '',
    ].join('\n')
    ctx.files[`src/main.${x}`] = [
      "import { StrictMode } from 'react'",
      "import { createRoot } from 'react-dom/client'",
      "import App from './App'",
      styled ? "import GlobalStyle from './styles/GlobalStyle'" : `import './index.${cssExt}'`,
      '',
      `createRoot(document.getElementById('root')${ts ? '!' : ''}).render(`,
      '  <StrictMode>',
      ...(styled ? ['    <GlobalStyle />'] : []),
      '    <App />',
      '  </StrictMode>,',
      ')',
      '',
    ].join('\n')
  }

  // Global styles
  if (styled) {
    ctx.files[`${stylesDir}/GlobalStyle.${sx}`] = [
      "import { createGlobalStyle } from 'styled-components'",
      '',
      'const GlobalStyle = createGlobalStyle`',
      ...[FONT_IMPORT, '', ...resetLines(ACCENTS[ctx.c.accent].hex), ...(ctx.c.animations ? ['', ...keyframes()] : [])].map((l) => (l ? '  ' + l : '')),
      '`',
      '',
      'export default GlobalStyle',
      '',
    ].join('\n')
  } else if (tailwind) {
    ctx.files[globalPath] = tailwindGlobal(ctx)
  } else {
    if (scss) ctx.files[`${stylesDir}/_variables.scss`] = scssVariables(ctx)
    ctx.files[globalPath] = plainGlobal(ctx, { scss, usePath: next ? '../styles/variables' : './styles/variables', rules: shellRules })
  }

  const usePath = '../styles/variables'
  if (o.components) {
    const children: { name: string; from: string }[] = []
    for (const s of spec.sections) {
      const path = `${compDir}/${s.component}.${x}`
      ctx.componentFiles[s.component] = path
      ctx.files[path] = reactFile(ctx, {
        path,
        fnName: s.component,
        sections: [s],
        cssImport: modules ? `./${s.component}.module.${cssExt}` : undefined,
      })
      if (modules) ctx.files[`${compDir}/${s.component}.module.${cssExt}`] = cssModule(ctx, [s], scss, usePath)
      children.push({ name: s.component, from: next ? `../components/${s.component}` : `./components/${s.component}` })
    }
    ctx.files[appPath] = reactFile(ctx, { path: appPath, fnName: next ? 'Home' : 'App', sections: [], shell, children })
  } else {
    ctx.files[appPath] = reactFile(ctx, {
      path: appPath,
      fnName: next ? 'Home' : 'App',
      sections: spec.sections,
      shell,
      cssImport: modules ? `./${next ? 'page' : 'App'}.module.${cssExt}` : undefined,
    })
    if (modules) ctx.files[`${next ? 'app/page' : 'src/App'}.module.${cssExt}`] = cssModule(ctx, spec.sections, scss, next ? '../styles/variables' : './styles/variables')
    spec.sections.forEach((s) => (ctx.componentFiles[s.component] = appPath))
  }
}

// ---------------------------------------------------------------------------
// Templates (Vue / Angular)
// ---------------------------------------------------------------------------

type Dialect = 'vue' | 'angular'

function tplText(text: string) {
  return splitInterp(text)
    .map((p) => (p.expr ? `{{ ${p.v} }}` : p.v))
    .join('')
}

function tplAttrs(node: SNode, ctx: Ctx, d: Dialect, extra: string[] = []) {
  const { o } = ctx
  const parts: string[] = [...extra]
  const bind = d === 'vue' ? (n: string) => `:${n}` : (n: string) => (n.startsWith('aria-') ? `[attr.${n}]` : `[${n}]`)
  const classBind = d === 'vue' ? ':class' : '[ngClass]'
  if (o.styling === 'tailwind') {
    const base = tw(ctx, node.tw)
    if (base) parts.push(`class="${base}"`)
    if (node.cond) parts.push(`${classBind}="${node.cond.when} ? ${quote(tw(ctx, node.cond.tw))} : ${quote(tw(ctx, node.cond.else))}"`)
  } else if (node.name) {
    parts.push(`class="${node.name}"`)
    if (node.cond) parts.push(`${classBind}="${node.cond.when} ? '${node.name}--${node.cond.key}' : '${node.name}--default'"`)
  }
  for (const [k, v] of Object.entries(node.attrs ?? {})) {
    const whole = v.match(/^\{([^}]+)\}$/)
    if (whole) parts.push(`${bind(k)}="${whole[1]}"`)
    else if (k === 'required') parts.push('required')
    else if (v.includes('{')) parts.push(d === 'vue' ? `${bind(k)}="\`${v.replace(/\{/g, '${')}\`"` : `${k}="${tplText(v)}"`)
    else parts.push(`${k}="${v}"`)
  }
  if (node.action) parts.push(d === 'vue' ? `@click="${node.action} = !${node.action}"` : `(click)="${node.action} = !${node.action}"`)
  return parts.length ? ' ' + parts.join(' ') : ''
}

function tplIcon(node: SNode, ctx: Ctx, d: Dialect) {
  const tailwind = ctx.o.styling === 'tailwind'
  const cls = tailwind ? ` class="${tw(ctx, node.tw)}"` : d === 'vue' ? ` :size="${node.size ?? 16}"` : ` [size]="${node.size ?? 16}"`
  const aria = node.attrs?.['aria-hidden'] ? ' aria-hidden="true"' : ''
  if (d === 'vue') return node.icon ? `<${node.icon}${cls}${aria} />` : `<component :is="${node.dynIcon}"${cls}${aria} />`
  const name = node.icon ? `name="${kebab(node.icon)}"` : `[name]="${node.dynIcon}"`
  return `<lucide-icon ${name}${cls}${aria}></lucide-icon>`
}

function emitTpl(node: SNode, depth: number, out: Out, ctx: Ctx, d: Dialect) {
  const extra: string[] = []
  let inner = depth
  const closers: string[] = []
  if (node.each) {
    if (d === 'vue') extra.push(`v-for="${node.each.as} in ${node.each.items}"`, `:key="${node.each.key}"`)
    else {
      out.push(depth, `@for (${node.each.as} of ${node.each.items}; track ${node.each.key}) {`)
      closers.push('}')
      inner++
    }
  }
  if (node.show) {
    if (d === 'vue') extra.push(`v-if="${node.show}"`)
    else {
      out.push(inner, `@if (${node.show}) {`)
      closers.push('}')
      inner++
    }
  }
  emitTplEl(node, inner, out, ctx, d, extra)
  closers.forEach((c, i) => out.push(inner - 1 - i, c))
}

function emitTplEl(node: SNode, depth: number, out: Out, ctx: Ctx, d: Dialect, extra: string[]) {
  if (node.tag === COMPONENT_TAG) return out.push(depth, d === 'vue' ? `<${node.name} />` : `<app-${kebab(node.name!)} />`)
  if (node.tag === 'icon') return out.push(depth, tplIcon(node, ctx, d))
  out.mark(node.name)
  const attrs = tplAttrs(node, ctx, d, extra)
  if (VOID.has(node.tag)) return out.push(depth, `<${node.tag}${attrs} />`)
  const kids = node.children ?? []
  const inline = kids.every((k) => typeof k === 'string') && kids.join('').length <= 64
  if (inline) return out.push(depth, `<${node.tag}${attrs}>${tplText(kids.join(''))}</${node.tag}>`)
  out.push(depth, `<${node.tag}${attrs}>`)
  for (const k of kids) {
    if (typeof k === 'string') out.push(depth + 1, tplText(k))
    else emitTpl(k, depth + 1, out, ctx, d)
  }
  out.push(depth, `</${node.tag}>`)
}

function genVue(ctx: Ctx) {
  const { o, spec } = ctx
  const ts = o.language === 'ts'
  const sx = ts ? 'ts' : 'js'
  const tailwind = o.styling === 'tailwind'
  const scss = o.styling === 'scss'
  const globalPath = `src/style.${scss ? 'scss' : 'css'}`

  ctx.files['package.json'] = pkg(
    projectSlug(ctx),
    { 'lucide-vue-next': '^0.511.0', vue: '^3.5.16' },
    {
      '@vitejs/plugin-vue': '^5.2.4',
      vite: '^6.3.5',
      ...(tailwind ? { tailwindcss: '^4.1.8', '@tailwindcss/vite': '^4.1.8' } : {}),
      ...(scss ? { sass: '^1.89.0' } : {}),
      ...(ts ? { typescript: '^5.8.3', 'vue-tsc': '^2.2.10' } : {}),
    },
    { dev: 'vite', build: ts ? 'vue-tsc -b && vite build' : 'vite build', preview: 'vite preview' },
  )
  ctx.files['index.html'] = [
    '<!doctype html>',
    '<html lang="en">',
    '  <head>',
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `    <title>${escapeHtml(ctx.c.brand)}</title>`,
    '  </head>',
    '  <body>',
    '    <div id="app"></div>',
    `    <script type="module" src="/src/main.${sx}"></script>`,
    '  </body>',
    '</html>',
    '',
  ].join('\n')
  ctx.files[`vite.config.${sx}`] = [
    "import { defineConfig } from 'vite'",
    "import vue from '@vitejs/plugin-vue'",
    ...(tailwind ? ["import tailwindcss from '@tailwindcss/vite'"] : []),
    '',
    'export default defineConfig({',
    `  plugins: [vue()${tailwind ? ', tailwindcss()' : ''}],`,
    '})',
    '',
  ].join('\n')
  ctx.files[`src/main.${sx}`] = ["import { createApp } from 'vue'", "import App from './App.vue'", `import './style.${scss ? 'scss' : 'css'}'`, '', "createApp(App).mount('#app')", ''].join('\n')
  if (scss) ctx.files['src/styles/_variables.scss'] = scssVariables(ctx)
  const shellRules = collectRules(ctx, [spec.shell], scss ? 'scss' : 'css')
  ctx.files[globalPath] = tailwind ? tailwindGlobal(ctx) : plainGlobal(ctx, { scss, usePath: './styles/variables', rules: shellRules })

  const sfc = (path: string, sections: Section[], shell?: SNode, children?: string[]) => {
    const out = new Out(path, ctx.map)
    const data = uniqueData(sections)
    const states = [...new Set(sections.flatMap((s) => s.state))]
    const icons = collectIcons(sections)
    out.push(0, `<script setup${ts ? ' lang="ts"' : ''}>`)
    if (states.length) out.push(0, "import { ref } from 'vue'")
    if (ts && data.some((d) => Object.values(d.fields).includes('icon'))) out.push(0, "import type { Component } from 'vue'")
    if (icons.length) out.push(0, `import { ${icons.join(', ')} } from 'lucide-vue-next'`)
    children?.forEach((c) => out.push(0, `import ${c} from './components/${c}.vue'`))
    out.blank()
    if (ts) data.forEach((d) => (typeLines(d, 'vue').forEach((l) => out.push(0, l)), out.blank()))
    data.forEach((d) => (dataLines(d, ctx, { decl: 'const', depth: 0, iconMode: 'ident' }).forEach((l) => out.push(0, l)), out.blank()))
    states.forEach((s) => out.push(0, `const ${s} = ref(false)`))
    out.blank()
    out.push(0, '</script>')
    out.push(0, '')
    out.push(0, '<template>')
    const root: SNode = shell ? { ...shell, children: children ? children.map((c) => ({ tag: COMPONENT_TAG, name: c })) : sections.map((s) => s.root) } : sections[0].root
    emitTpl(root, 1, out, ctx, 'vue')
    out.push(0, '</template>')
    if (!tailwind && !children) {
      const rules = collectRules(ctx, sections.map((s) => s.root), scss ? 'scss' : 'css')
      const usePath = path.startsWith('src/components/') ? '../styles/variables' : './styles/variables'
      out.push(0, '')
      out.push(0, `<style scoped${scss ? ' lang="scss"' : ''}>`)
      if (scss) out.push(0, `@use '${usePath}' as *;`), out.push(0, '')
      renderRules(rules, scss, (n) => `.${n}`).split('\n').forEach((l) => out.push(0, l))
      out.push(0, '</style>')
    }
    return out.toString()
  }

  if (o.components) {
    for (const s of spec.sections) {
      const path = `src/components/${s.component}.vue`
      ctx.componentFiles[s.component] = path
      ctx.files[path] = sfc(path, [s])
    }
    ctx.files['src/App.vue'] = sfc('src/App.vue', [], spec.shell, spec.sections.map((s) => s.component))
  } else {
    ctx.files['src/App.vue'] = sfc('src/App.vue', spec.sections, spec.shell)
    spec.sections.forEach((s) => (ctx.componentFiles[s.component] = 'src/App.vue'))
  }
}

function genAngular(ctx: Ctx) {
  const { o, spec } = ctx
  const tailwind = o.styling === 'tailwind'
  const scss = o.styling === 'scss'
  const ext = scss ? 'scss' : 'css'
  const allIcons = collectIcons(spec.sections)

  ctx.files['package.json'] = pkg(
    projectSlug(ctx),
    {
      '@angular/common': '^20.0.0',
      '@angular/compiler': '^20.0.0',
      '@angular/core': '^20.0.0',
      '@angular/platform-browser': '^20.0.0',
      'lucide-angular': '^0.511.0',
      rxjs: '^7.8.2',
      tslib: '^2.8.1',
    },
    {
      '@angular/build': '^20.0.0',
      '@angular/cli': '^20.0.0',
      '@angular/compiler-cli': '^20.0.0',
      typescript: '^5.8.3',
      ...(tailwind ? { tailwindcss: '^4.1.8', '@tailwindcss/postcss': '^4.1.8', postcss: '^8.5.4' } : {}),
    },
    { start: 'ng serve', build: 'ng build' },
  )
  if (tailwind) ctx.files['.postcssrc.json'] = '{\n  "plugins": {\n    "@tailwindcss/postcss": {}\n  }\n}\n'
  ctx.files['src/index.html'] = [
    '<!doctype html>',
    '<html lang="en">',
    '  <head>',
    '    <meta charset="utf-8" />',
    `    <title>${escapeHtml(ctx.c.brand)}</title>`,
    '    <base href="/" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '  </head>',
    '  <body>',
    '    <app-root></app-root>',
    '  </body>',
    '</html>',
    '',
  ].join('\n')
  ctx.files['src/main.ts'] = [
    "import { importProvidersFrom } from '@angular/core'",
    "import { bootstrapApplication } from '@angular/platform-browser'",
    `import { LucideAngularModule, ${allIcons.join(', ')} } from 'lucide-angular'`,
    "import { AppComponent } from './app/app.component'",
    '',
    'bootstrapApplication(AppComponent, {',
    `  providers: [importProvidersFrom(LucideAngularModule.pick({ ${allIcons.join(', ')} }))],`,
    '}).catch((err) => console.error(err))',
    '',
  ].join('\n')
  if (scss) ctx.files['src/styles/_variables.scss'] = scssVariables(ctx)
  const shellRules = collectRules(ctx, [spec.shell], scss ? 'scss' : 'css')
  ctx.files[`src/styles.${ext}`] = tailwind ? tailwindGlobal(ctx) : plainGlobal(ctx, { scss, usePath: './styles/variables', rules: shellRules })

  const component = (path: string, cls: string, selector: string, sections: Section[], opts: { shell?: SNode; children?: string[]; styleUrl?: string }) => {
    const out = new Out(path, ctx.map)
    const data = uniqueData(sections)
    const states = [...new Set(sections.flatMap((s) => s.state))]
    const roots: SNode[] = opts.shell
      ? [{ ...opts.shell, children: opts.children ? opts.children.map((c) => ({ tag: COMPONENT_TAG, name: c })) : sections.map((s) => s.root) }]
      : sections.map((s) => s.root)
    let hasCond = false
    let hasIcon = false
    roots.forEach((r) => walk(r, (n) => ((hasCond ||= !!n.cond), (hasIcon ||= n.tag === 'icon'))))
    out.push(0, "import { Component } from '@angular/core'")
    if (hasCond) out.push(0, "import { NgClass } from '@angular/common'")
    if (hasIcon) out.push(0, "import { LucideAngularModule } from 'lucide-angular'")
    opts.children?.forEach((c) => out.push(0, `import { ${c}Component } from './components/${kebab(c)}/${kebab(c)}.component'`))
    out.blank()
    data.forEach((d) => (typeLines(d, 'angular').forEach((l) => out.push(0, l)), out.blank()))
    const imports = [...(hasIcon ? ['LucideAngularModule'] : []), ...(hasCond ? ['NgClass'] : []), ...(opts.children ?? []).map((c) => `${c}Component`)]
    out.push(0, '@Component({')
    out.push(1, `selector: '${selector}',`)
    if (imports.length) out.push(1, `imports: [${imports.join(', ')}],`)
    out.push(1, 'template: `')
    roots.forEach((r) => emitTpl(r, 2, out, ctx, 'angular'))
    out.push(1, '`,')
    if (opts.styleUrl) out.push(1, `styleUrl: '${opts.styleUrl}',`)
    out.push(0, '})')
    out.push(0, `export class ${cls} {`)
    data.forEach((d, i) => {
      if (i) out.blank()
      dataLines(d, ctx, { decl: 'field', depth: 1, iconMode: 'kebab' }).forEach((l) => out.lines.push(l))
    })
    if (states.length) {
      if (data.length) out.blank()
      states.forEach((s) => out.push(1, `${s} = false`))
    }
    out.push(0, '}')
    return out.toString()
  }

  const styleFor = (sections: Section[], usePath: string) => {
    const rules = collectRules(ctx, sections.map((s) => s.root), scss ? 'scss' : 'css')
    return (scss ? `@use '${usePath}' as *;\n\n` : '') + renderRules(rules, scss, (n) => `.${n}`) + '\n'
  }

  if (o.components) {
    for (const s of spec.sections) {
      const k = kebab(s.component)
      const base = `src/app/components/${k}/${k}.component`
      ctx.componentFiles[s.component] = `${base}.ts`
      ctx.files[`${base}.ts`] = component(`${base}.ts`, `${s.component}Component`, `app-${k}`, [s], { styleUrl: tailwind ? undefined : `./${k}.component.${ext}` })
      if (!tailwind) ctx.files[`${base}.${ext}`] = styleFor([s], '../../../styles/variables')
    }
    ctx.files['src/app/app.component.ts'] = component('src/app/app.component.ts', 'AppComponent', 'app-root', [], {
      shell: spec.shell,
      children: spec.sections.map((s) => s.component),
    })
  } else {
    ctx.files['src/app/app.component.ts'] = component('src/app/app.component.ts', 'AppComponent', 'app-root', spec.sections, {
      shell: spec.shell,
      styleUrl: tailwind ? undefined : `./app.component.${ext}`,
    })
    if (!tailwind) ctx.files[`src/app/app.component.${ext}`] = styleFor(spec.sections, '../styles/variables')
    spec.sections.forEach((s) => (ctx.componentFiles[s.component] = 'src/app/app.component.ts'))
  }
}

// ---------------------------------------------------------------------------
// Static HTML
// ---------------------------------------------------------------------------

export function resolvePath(expr: string, scope: Record<string, unknown>): unknown {
  return expr.split('.').reduce<unknown>((acc, key) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[key] : undefined), scope)
}

export function interpolate(text: string, scope: Record<string, unknown>) {
  return splitInterp(text)
    .map((p) => (p.expr ? String(resolvePath(p.v, scope) ?? '') : p.v))
    .join('')
}

function emitHtml(node: SNode, depth: number, out: Out, ctx: Ctx, scope: Record<string, unknown>) {
  if (node.each) {
    const items = (resolvePath(node.each.items, scope) as unknown[]) ?? []
    items.forEach((item) => emitHtmlEl(node, depth, out, ctx, { ...scope, [node.each!.as]: item }))
    return
  }
  emitHtmlEl(node, depth, out, ctx, scope)
}

function emitHtmlEl(node: SNode, depth: number, out: Out, ctx: Ctx, scope: Record<string, unknown>) {
  const tailwind = ctx.o.styling === 'tailwind'
  if (node.tag === 'icon') {
    const name = kebab(node.icon ?? String(resolvePath(node.dynIcon!, scope)))
    const cls = tailwind ? ` class="${tw(ctx, node.tw)}"` : ` width="${node.size ?? 16}" height="${node.size ?? 16}"`
    return out.push(depth, `<i data-lucide="${name}"${cls}${node.attrs?.['aria-hidden'] ? ' aria-hidden="true"' : ''}></i>`)
  }
  out.mark(node.name)
  const parts: string[] = []
  const on = node.cond ? Boolean(resolvePath(node.cond.when, scope)) : false
  if (tailwind) {
    const cls = [tw(ctx, node.tw), node.cond ? tw(ctx, on ? node.cond.tw : node.cond.else) : ''].filter(Boolean).join(' ')
    if (cls) parts.push(`class="${cls}"`)
  } else if (node.name) {
    parts.push(`class="${node.name}${node.cond ? ` ${node.name}--${on ? node.cond.key : 'default'}` : ''}"`)
  }
  if (node.show) parts.push(`id="mobile-menu"`, 'hidden')
  for (const [k, v] of Object.entries(node.attrs ?? {})) {
    if (k === 'required') parts.push('required')
    else parts.push(`${k}="${escapeHtml(interpolate(v, scope))}"`)
  }
  if (node.action) parts.push('data-menu-toggle', 'aria-controls="mobile-menu"')
  const attrs = parts.length ? ' ' + parts.join(' ') : ''
  if (VOID.has(node.tag)) return out.push(depth, `<${node.tag}${attrs} />`)
  const kids = node.children ?? []
  const inline = kids.every((k) => typeof k === 'string') && kids.join('').length <= 64
  if (inline) return out.push(depth, `<${node.tag}${attrs}>${escapeHtml(interpolate(kids.join(''), scope))}</${node.tag}>`)
  out.push(depth, `<${node.tag}${attrs}>`)
  for (const k of kids) {
    if (typeof k === 'string') out.push(depth + 1, escapeHtml(interpolate(k, scope)))
    else emitHtml(k, depth + 1, out, ctx, scope)
  }
  out.push(depth, `</${node.tag}>`)
}

function genHtml(ctx: Ctx) {
  const { o, spec } = ctx
  const tailwind = o.styling === 'tailwind'
  const scss = o.styling === 'scss'
  const out = new Out('index.html', ctx.map)
  const scope: Record<string, unknown> = { menuOpen: false }
  spec.sections.forEach((s) => s.data.forEach((d) => (scope[d.name] = d.items)))
  const hasMenu = spec.sections.some((s) => s.state.includes('menuOpen'))

  out.push(0, '<!doctype html>')
  out.push(0, '<html lang="en">')
  out.push(1, '<head>')
  out.push(2, '<meta charset="UTF-8" />')
  out.push(2, '<meta name="viewport" content="width=device-width, initial-scale=1.0" />')
  out.push(2, `<title>${escapeHtml(ctx.c.brand)}</title>`)
  if (tailwind) {
    out.push(2, '<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>')
    out.push(2, '<style type="text/tailwindcss">')
    tailwindGlobal(ctx, false)
      .replace("@import 'tailwindcss';\n\n", '')
      .trimEnd()
      .split('\n')
      .forEach((l) => out.push(3, l))
    out.push(2, '</style>')
    out.push(2, '<link rel="preconnect" href="https://fonts.googleapis.com" />')
    out.push(2, '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />')
  } else {
    out.push(2, `<link rel="stylesheet" href="styles.css" />${scss ? ' <!-- compiled from styles.scss -->' : ''}`)
  }
  out.push(2, '<script src="https://unpkg.com/lucide@latest" defer></script>')
  out.push(2, '<script src="script.js" defer></script>')
  out.push(1, '</head>')
  out.push(1, '<body>')
  const root: SNode = { ...spec.shell, children: spec.sections.map((s) => s.root) }
  spec.sections.forEach((s) => (ctx.componentFiles[s.component] = 'index.html'))
  emitHtml(root, 2, out, ctx, scope)
  out.push(1, '</body>')
  out.push(0, '</html>')
  ctx.files['index.html'] = out.toString()

  if (!tailwind) {
    const rules = collectRules(ctx, [spec.shell, ...spec.sections.map((s) => s.root)], scss ? 'scss' : 'css')
    if (scss) {
      ctx.files['styles.scss'] = [scssVariables(ctx).trimEnd(), '', plainGlobal(ctx, { scss: true, rules }).trimEnd(), ''].join('\n')
    } else ctx.files['styles.css'] = plainGlobal(ctx, { scss: false, rules })
  }
  ctx.files['script.js'] = [
    "document.addEventListener('DOMContentLoaded', () => {",
    '  window.lucide?.createIcons()',
    ...(hasMenu
      ? [
          '',
          "  const toggle = document.querySelector('[data-menu-toggle]')",
          "  const menu = document.getElementById('mobile-menu')",
          '',
          "  toggle?.addEventListener('click', () => {",
          '    const open = menu.hasAttribute(\'hidden\')',
          "    menu.toggleAttribute('hidden', !open)",
          "    toggle.setAttribute('aria-expanded', String(open))",
          '  })',
        ]
      : []),
    '})',
    '',
  ].join('\n')
}

// ---------------------------------------------------------------------------

const ENTRY_COMPONENT = ['Hero', 'Overview', 'LoginForm']

export function generateProject(config: SiteConfig, rawOptions: GenOptions): CodegenResult {
  const o = normalizeOptions(rawOptions)
  const spec = buildSpec(config)
  const ctx: Ctx = { o, c: config, spec, map: {}, files: {}, componentFiles: {}, entry: '' }
  if (o.framework === 'react' || o.framework === 'next') genReact(ctx)
  else if (o.framework === 'vue') genVue(ctx)
  else if (o.framework === 'angular') genAngular(ctx)
  else genHtml(ctx)
  const main = spec.sections.find((s) => ENTRY_COMPONENT.includes(s.component))
  ctx.entry = (main && ctx.componentFiles[main.component]) || Object.keys(ctx.files)[0]
  return { files: ctx.files, sourceMap: ctx.map, entry: ctx.entry, componentFiles: ctx.componentFiles, options: o }
}

export function languageFor(path: string): 'tsx' | 'ts' | 'css' | 'scss' | 'html' | 'vue' | 'json' | 'js' {
  if (path.endsWith('.tsx') || path.endsWith('.jsx')) return 'tsx'
  if (path.endsWith('.ts') || path.endsWith('.mjs')) return 'ts'
  if (path.endsWith('.js')) return 'js'
  if (path.endsWith('.scss')) return 'scss'
  if (path.endsWith('.css')) return 'css'
  if (path.endsWith('.vue')) return 'vue'
  if (path.endsWith('.json')) return 'json'
  return 'html'
}

export function getSpec(config: SiteConfig) {
  return buildSpec(config)
}
