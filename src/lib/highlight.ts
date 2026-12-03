export type Token = { t: string; v: string }
export type Lang = 'tsx' | 'ts' | 'js' | 'css' | 'scss' | 'html' | 'vue' | 'json' | 'bash'

const KEYWORDS = new Set(
  'import from export default const let var function return if else for while type interface extends as new class async await true false null undefined typeof of in try catch throw switch case break continue void this implements private public readonly satisfies'.split(
    ' ',
  ),
)

function pusher(out: Token[]) {
  return (t: string, v: string) => {
    const last = out[out.length - 1]
    if (last && last.t === t) last.v += v
    else out.push({ t, v })
  }
}

const RE = {
  comment: /\/\/[^\n]*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/y,
  string: /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/y,
  tag: /<\/?([A-Za-z][\w.:-]*)/y,
  attr: /[@:#]?[A-Za-z_][\w.:-]*/y,
  number: /\d+(?:\.\d+)?(?:px|rem|em|ms|s|%)?\b/y,
  ident: /[A-Za-z_$][\w$]*/y,
  space: /\s+/y,
  text: /[^<{}\n]+/y,
  punct: /[{}()[\];,.:=<>+\-*/!?&|%^~@#]/y,
}

function at(re: RegExp, code: string, i: number) {
  re.lastIndex = i
  return re.exec(code)
}

function isWordChar(ch: string | undefined) {
  return !!ch && /[A-Za-z0-9]/.test(ch)
}

function tokenizeJs(code: string, lang: Lang): Token[] {
  const out: Token[] = []
  const push = pusher(out)
  const markup = lang === 'html' || lang === 'vue'
  let i = 0
  let inTag = false
  let tagName = ''
  let textMode = markup

  while (i < code.length) {
    const ch = code[i]
    let m: RegExpExecArray | null

    if ((m = at(RE.comment, code, i)) && !(markup && m[0].startsWith('//') && !inTag && textMode)) {
      push('c', m[0])
      i += m[0].length
      continue
    }
    // An apostrophe directly after a letter ("Here's") is prose, not a string literal.
    const quoteStart = (ch === '"' || ch === "'" || ch === '`') && !(ch === "'" && isWordChar(code[i - 1]))
    if (quoteStart && (inTag || !(markup && textMode) || ch !== "'")) {
      if ((m = at(RE.string, code, i))) {
        push('s', m[0])
        i += m[0].length
        continue
      }
    }
    if (ch === '<' && !isWordChar(code[i - 1]) && (m = at(RE.tag, code, i))) {
      const isClose = m[0][1] === '/'
      push('p', isClose ? '</' : '<')
      push(/^[A-Z]/.test(m[1]) ? 'T' : 't', m[1])
      inTag = true
      tagName = isClose ? '' : m[1].toLowerCase()
      i += m[0].length
      continue
    }
    if (inTag && (ch === '>' || code.startsWith('/>', i))) {
      const v = ch === '>' ? '>' : '/>'
      push('p', v)
      i += v.length
      inTag = false
      if (markup && tagName === 'style' && v === '>') {
        const end = code.indexOf('</style', i)
        const stop = end === -1 ? code.length : end
        out.push(...tokenizeCss(code.slice(i, stop)))
        i = stop
        continue
      }
      textMode = markup && tagName !== 'script'
      if ((m = at(RE.text, code, i)) && /\S/.test(m[0])) {
        push('x', m[0])
        i += m[0].length
      }
      continue
    }
    if (inTag && (m = at(RE.attr, code, i))) {
      push('a', m[0])
      i += m[0].length
      continue
    }
    if (markup && textMode && !inTag && (m = at(RE.text, code, i)) && /\S/.test(m[0])) {
      push('x', m[0])
      i += m[0].length
      continue
    }
    if (!isWordChar(code[i - 1]) && (m = at(RE.number, code, i))) {
      push('n', m[0])
      i += m[0].length
      continue
    }
    if ((m = at(RE.ident, code, i))) {
      const word = m[0]
      let j = i + word.length
      while (code[j] === ' ') j++
      const next = code[j]
      let t = 'x'
      if (KEYWORDS.has(word)) t = 'k'
      else if (next === '(' || (next === '`' && code[i - 1] === '.')) t = 'f'
      else if (/^[A-Z]/.test(word)) t = 'T'
      else if (code[i - 1] === '.' || (next === ':' && code[j + 1] !== ':')) t = 'v'
      push(t, word)
      i += word.length
      continue
    }
    if ((m = at(RE.space, code, i))) {
      push('', m[0])
      i += m[0].length
      continue
    }
    if ((m = at(RE.punct, code, i))) {
      push('p', m[0])
      i += 1
      continue
    }
    push('x', ch)
    i += 1
  }
  return out
}

function tokenizeCss(code: string): Token[] {
  const out: Token[] = []
  const push = pusher(out)
  const patterns: [string, RegExp][] = [
    ['c', /\/\*[\s\S]*?\*\/|\/\/[^\n]*/y],
    ['s', /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y],
    ['k', /@[\w-]+/y],
    ['v', /\$[\w-]+|--[\w-]+/y],
    ['n', /#[0-9a-fA-F]{3,8}\b/y],
    ['n', /-?\d*\.?\d+(?:px|rem|em|%|s|ms|vh|vw|deg|fr)?/y],
  ]
  let i = 0
  let inValue = false
  while (i < code.length) {
    let matched = false
    for (const [t, re] of patterns) {
      re.lastIndex = i
      const m = re.exec(code)
      if (m && m[0]) {
        push(t, m[0])
        i += m[0].length
        matched = true
        break
      }
    }
    if (matched) continue
    const ch = code[i]
    const word = at(/-?[A-Za-z_][\w-]*/y, code, i)
    if (word) {
      const rest = code.slice(i + word[0].length, i + word[0].length + 200)
      let t: string
      if (inValue) t = /^\s*\(/.test(rest) ? 'f' : 'x'
      else {
        const isProp = /^\s*:(?!:)[^;{}]*[;}]/.test(rest) && !/^\s*:[\w-]+\s*[{,]/.test(rest)
        t = isProp ? 'v' : 'f'
      }
      push(t, word[0])
      i += word[0].length
      continue
    }
    if (ch === ':' && !inValue) {
      const prev = out[out.length - 1]
      const prevNonSpace = prev?.t === '' ? out[out.length - 2] : prev
      if (prevNonSpace?.t === 'v') inValue = true
    } else if (ch === ';' || ch === '{' || ch === '}') inValue = false
    push(/\s/.test(ch) ? '' : 'p', ch)
    i += 1
  }
  return out
}

function tokenizeJson(code: string): Token[] {
  const out: Token[] = []
  const push = pusher(out)
  let i = 0
  while (i < code.length) {
    let m: RegExpExecArray | null
    if ((m = at(/"(?:\\.|[^"\\])*"/y, code, i))) {
      const isKey = /^\s*:/.test(code.slice(i + m[0].length))
      push(isKey ? 'v' : 's', m[0])
      i += m[0].length
    } else if ((m = at(/-?\d+(?:\.\d+)?/y, code, i))) {
      push('n', m[0])
      i += m[0].length
    } else if ((m = at(/true|false|null/y, code, i))) {
      push('k', m[0])
      i += m[0].length
    } else {
      push(/\s/.test(code[i]) ? '' : 'p', code[i])
      i++
    }
  }
  return out
}

function tokenizeBash(code: string): Token[] {
  const out: Token[] = []
  const push = pusher(out)
  for (const [li, line] of code.split('\n').entries()) {
    if (li) push('', '\n')
    if (line.trimStart().startsWith('#')) {
      push('c', line)
      continue
    }
    let first = true
    for (const part of line.split(/(\s+)/)) {
      if (!part) continue
      if (/^\s+$/.test(part)) push('', part)
      else if (first) {
        push(part === '$' ? 'p' : 'f', part)
        if (part !== '$') first = false
      } else if (part.startsWith('-')) push('a', part)
      else if (/^["']/.test(part)) push('s', part)
      else push('x', part)
    }
  }
  return out
}

export function tokenize(code: string, lang: Lang): Token[] {
  if (lang === 'css' || lang === 'scss') return tokenizeCss(code)
  if (lang === 'json') return tokenizeJson(code)
  if (lang === 'bash') return tokenizeBash(code)
  return tokenizeJs(code, lang)
}

/** Splits tokens into lines so each line can be rendered independently. */
export function tokenLines(code: string, lang: Lang): Token[][] {
  const lines: Token[][] = [[]]
  for (const tok of tokenize(code, lang)) {
    const parts = tok.v.split('\n')
    parts.forEach((p, idx) => {
      if (idx > 0) lines.push([])
      if (p) lines[lines.length - 1].push({ t: tok.t, v: p })
    })
  }
  return lines
}
