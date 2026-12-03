import type { Lang } from './highlight'

export type Problem = { line: number; col: number; message: string; severity: 'error' | 'warning' }

const CLOSER: Record<string, string> = { '(': ')', '[': ']', '{': '}' }
const OPENER: Record<string, string> = { ')': '(', ']': '[', '}': '{' }
const VOID_TAGS = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'base', 'source', 'area', 'col', 'wbr'])

const isWord = (ch?: string) => !!ch && /[A-Za-z0-9]/.test(ch)

/** Lightweight structural checks: bracket balance, unterminated strings, and markup tag nesting. */
export function lint(code: string, lang: Lang): Problem[] {
  if (lang === 'json') {
    try {
      JSON.parse(code)
      return []
    } catch (e) {
      return [{ line: 1, col: 1, message: (e as Error).message, severity: 'error' }]
    }
  }
  const markup = lang === 'html' || lang === 'vue'
  const problems: Problem[] = []
  const stack: { ch: string; line: number; col: number }[] = []
  let line = 1
  let col = 0
  let i = 0

  const skip = (chunk: string) => {
    line += chunk.split('\n').length - 1
    i += chunk.length
  }

  while (i < code.length) {
    const ch = code[i]
    col++
    if (ch === '\n') {
      line++
      col = 0
      i++
      continue
    }
    if (code.startsWith('/*', i)) {
      const end = code.indexOf('*/', i + 2)
      skip(code.slice(i, end === -1 ? code.length : end + 2))
      continue
    }
    if (code.startsWith('<!--', i)) {
      const end = code.indexOf('-->', i)
      skip(code.slice(i, end === -1 ? code.length : end + 3))
      continue
    }
    if (!markup && code.startsWith('//', i) && code[i - 1] !== ':') {
      const end = code.indexOf('\n', i)
      i = end === -1 ? code.length : end
      continue
    }
    if (!markup && (ch === '"' || ch === '`' || (ch === "'" && !isWord(code[i - 1])))) {
      const startLine = line
      const startCol = col
      let j = i + 1
      let closed = false
      while (j < code.length) {
        if (code[j] === '\\') {
          j += 2
          continue
        }
        if (code[j] === ch) {
          closed = true
          break
        }
        if (code[j] === '\n') {
          if (ch !== '`') break
          line++
        }
        j++
      }
      if (!closed) {
        problems.push({ line: startLine, col: startCol, message: 'Unterminated string literal', severity: 'error' })
        const nl = code.indexOf('\n', i)
        i = nl === -1 ? code.length : nl
        continue
      }
      i = j + 1
      continue
    }
    if (CLOSER[ch]) stack.push({ ch, line, col })
    else if (OPENER[ch]) {
      const top = stack.pop()
      if (!top) problems.push({ line, col, message: `Unexpected '${ch}'`, severity: 'error' })
      else if (top.ch !== OPENER[ch]) {
        problems.push({ line, col, message: `Expected '${CLOSER[top.ch]}' to close '${top.ch}' from line ${top.line}`, severity: 'error' })
      }
    }
    i++
  }
  for (const open of stack.slice(-3)) {
    problems.push({ line: open.line, col: open.col, message: `'${open.ch}' was never closed`, severity: 'error' })
  }
  if (lang === 'tsx' || markup) problems.push(...lintTags(code))
  return dedupe(problems)
}

function lintTags(code: string): Problem[] {
  const problems: Problem[] = []
  const stack: { name: string; line: number }[] = []
  const re = /<(\/?)([A-Za-z][\w.-]*)((?:=>|"[^"]*"|'[^']*'|[^<>"'])*?)(\/?)>/g
  const lineAt = (idx: number) => code.slice(0, idx).split('\n').length
  let m: RegExpExecArray | null
  while ((m = re.exec(code))) {
    const [, close, name, , selfClose] = m
    // `Array<Item>`-style generics: an opening `<` glued to an identifier is not markup.
    const prev = code[m.index - 1]
    if (!close && prev && /[\w$.]/.test(prev)) continue
    if (selfClose || VOID_TAGS.has(name.toLowerCase())) continue
    if (close) {
      const top = stack[stack.length - 1]
      if (!top) {
        problems.push({ line: lineAt(m.index), col: 1, message: `Unexpected closing tag </${name}>`, severity: 'error' })
      } else if (top.name !== name) {
        problems.push({
          line: lineAt(m.index),
          col: 1,
          message: `Expected </${top.name}> (opened on line ${top.line}) but found </${name}>`,
          severity: 'error',
        })
        const idx = stack.map((s) => s.name).lastIndexOf(name)
        if (idx !== -1) stack.length = idx
      } else stack.pop()
    } else stack.push({ name, line: lineAt(m.index) })
  }
  for (const open of stack.slice(-2)) {
    problems.push({ line: open.line, col: 1, message: `<${open.name}> is never closed`, severity: 'error' })
  }
  return problems
}

function dedupe(problems: Problem[]) {
  const seen = new Set<string>()
  return problems
    .filter((p) => {
      const key = `${p.line}:${p.message}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => a.line - b.line)
    .slice(0, 20)
}
