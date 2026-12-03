import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { tokenLines, type Lang } from '@/lib/highlight'
import type { Problem } from '@/lib/lint'
import { cn } from '@/lib/utils'
import { Tokens } from './CodeBlock'

const LINE_H = 20
const PAD_Y = 12
const PAIRS: Record<string, string> = { '(': ')', '[': ']', '{': '}' }
// Reveal requests are one-shot: a remount (e.g. switching tabs) must not replay an old one.
let lastReveal = 0

function offsetOfLine(text: string, line: number) {
  let idx = 0
  for (let l = 1; l < line; l++) {
    const next = text.indexOf('\n', idx)
    if (next === -1) return text.length
    idx = next + 1
  }
  return idx
}

export type EditorProps = {
  value: string
  onChange: (v: string) => void
  lang: Lang
  ariaLabel: string
  problems?: Problem[]
  readOnly?: boolean
  reveal?: { line: number; nonce: number } | null
  onCursor?: (line: number, col: number) => void
  onUndo?: () => void
  onRedo?: () => void
  onSave?: () => void
  onFormat?: () => void
  className?: string
}

/**
 * Lightweight Monaco-style editor: a transparent textarea layered over
 * syntax-highlighted lines so native selection, IME, and accessibility keep working.
 */
export function CodeEditor({ value, onChange, lang, ariaLabel, problems = [], readOnly, reveal, onCursor, onUndo, onRedo, onSave, onFormat, className }: EditorProps) {
  const taRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const pendingSel = useRef<[number, number] | null>(null)
  const [cursorLine, setCursorLine] = useState(1)
  const [flash, setFlash] = useState<{ line: number; nonce: number } | null>(null)
  const lines = useMemo(() => tokenLines(value, lang), [value, lang])
  const problemLines = useMemo(() => new Map(problems.map((p) => [p.line, p])), [problems])

  useLayoutEffect(() => {
    if (pendingSel.current && taRef.current) {
      taRef.current.setSelectionRange(...pendingSel.current)
      pendingSel.current = null
    }
  }, [value])

  useEffect(() => {
    if (!reveal || reveal.nonce <= lastReveal) return
    lastReveal = reveal.nonce
    const el = scrollRef.current
    const ta = taRef.current
    if (el) el.scrollTo({ top: Math.max(0, (reveal.line - 1) * LINE_H - el.clientHeight / 3), behavior: 'smooth' })
    if (ta) {
      const idx = offsetOfLine(value, reveal.line)
      ta.focus({ preventScroll: true })
      ta.setSelectionRange(idx, idx)
    }
    setCursorLine(reveal.line)
    setFlash(reveal)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reveal?.nonce])

  const updateCursor = () => {
    const ta = taRef.current
    if (!ta) return
    const before = value.slice(0, ta.selectionStart)
    const line = before.split('\n').length
    const col = ta.selectionStart - before.lastIndexOf('\n')
    setCursorLine(line)
    onCursor?.(line, col)
  }

  const apply = (next: string, selStart: number, selEnd = selStart) => {
    pendingSel.current = [selStart, selEnd]
    onChange(next)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget
    const s = ta.selectionStart
    const en = ta.selectionEnd
    const mod = e.metaKey || e.ctrlKey
    const key = e.key.toLowerCase()
    if (mod && key === 'z') {
      e.preventDefault()
      return e.shiftKey ? onRedo?.() : onUndo?.()
    }
    if (mod && key === 'y') return e.preventDefault(), onRedo?.()
    if (mod && key === 's') return e.preventDefault(), onSave?.()
    if (mod && e.shiftKey && key === 'f') return e.preventDefault(), onFormat?.()
    if (readOnly) return

    if (e.key === 'Tab') {
      e.preventDefault()
      if (s === en && !e.shiftKey) return apply(value.slice(0, s) + '  ' + value.slice(en), s + 2)
      const lineStart = value.lastIndexOf('\n', s - 1) + 1
      const block = value.slice(lineStart, en)
      const before = block.split('\n')
      const after = e.shiftKey ? before.map((l) => l.replace(/^ {1,2}/, '')) : before.map((l) => '  ' + l)
      const nextBlock = after.join('\n')
      const firstDelta = after[0].length - before[0].length
      return apply(value.slice(0, lineStart) + nextBlock + value.slice(en), Math.max(lineStart, s + firstDelta), en + (nextBlock.length - block.length))
    }
    if (e.key === 'Enter' && !mod && !e.nativeEvent.isComposing) {
      e.preventDefault()
      const lineStart = value.lastIndexOf('\n', s - 1) + 1
      const current = value.slice(lineStart, s)
      const indent = current.match(/^\s*/)![0]
      const trimmed = current.trimEnd()
      const opensTag = /<[A-Za-z][^<>]*>$/.test(trimmed) && !/\/>$/.test(trimmed) && !/<\/[^>]+>$/.test(trimmed)
      const opens = /[{([]$/.test(trimmed) || opensTag
      let insert = '\n' + indent + (opens ? '  ' : '')
      const caret = s + insert.length
      if (opens && /^[})\]]|^<\//.test(value.slice(en, en + 2))) insert += '\n' + indent
      return apply(value.slice(0, s) + insert + value.slice(en), caret)
    }
    if (PAIRS[e.key] && !mod) {
      e.preventDefault()
      const sel = value.slice(s, en)
      return apply(value.slice(0, s) + e.key + sel + PAIRS[e.key] + value.slice(en), s + 1, s + 1 + sel.length)
    }
    if ((e.key === ')' || e.key === ']' || e.key === '}') && s === en && value[s] === e.key) {
      e.preventDefault()
      ta.setSelectionRange(s + 1, s + 1)
    }
  }

  return (
    <div
      ref={scrollRef}
      className={cn('relative h-full overflow-auto bg-code font-mono text-[13px] scrollbar-thin [font-variant-ligatures:none]', className)}
      style={{ lineHeight: `${LINE_H}px` }}
    >
      <div className="flex min-h-full w-max min-w-full">
        <div aria-hidden className="sticky left-0 z-10 shrink-0 bg-code text-right text-subtle/55 select-none" style={{ paddingTop: PAD_Y, paddingBottom: PAD_Y }}>
          {lines.map((_, i) => {
            const n = i + 1
            const p = problemLines.get(n)
            return (
              <div key={i} title={p?.message} className={cn('relative flex h-5 items-center justify-end pr-3 pl-5 tabular-nums', n === cursorLine && 'text-fg/80', p && 'text-danger')}>
                {p && <span className="absolute left-2 size-1.5 rounded-full bg-danger shadow-[0_0_8px_var(--danger)]" />}
                {n}
              </div>
            )
          })}
        </div>
        <div className="relative grid flex-1" style={{ paddingTop: PAD_Y, paddingBottom: PAD_Y }}>
          <div aria-hidden className="pointer-events-none absolute inset-x-0" style={{ top: PAD_Y }}>
            <div className="absolute inset-x-0 h-5 bg-fg/[0.04]" style={{ top: (cursorLine - 1) * LINE_H }} />
            {[...problemLines.keys()].map((line) => (
              <div
                key={line}
                className="absolute inset-x-0 h-5 bg-danger/[0.08]"
                style={{
                  top: (line - 1) * LINE_H,
                  backgroundImage: 'radial-gradient(circle at 2px 2px, var(--danger) 0.9px, transparent 1.2px)',
                  backgroundSize: '5px 4px',
                  backgroundPosition: '12px 17px',
                  backgroundRepeat: 'repeat-x',
                }}
              />
            ))}
            {flash && <div key={flash.nonce} className="absolute inset-x-0 h-5 animate-flash" style={{ top: (flash.line - 1) * LINE_H }} />}
          </div>
          <pre aria-hidden className="pointer-events-none relative col-start-1 row-start-1 m-0 pr-10 pl-4 whitespace-pre text-[var(--tok-plain)]" style={{ font: 'inherit', lineHeight: 'inherit' }}>
            {lines.map((toks, i) => (
              <div key={i} className="h-5">
                {toks.length ? <Tokens tokens={toks} /> : ' '}
              </div>
            ))}
          </pre>
          <textarea
            ref={taRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            onSelect={updateCursor}
            onKeyUp={updateCursor}
            onClick={updateCursor}
            readOnly={readOnly}
            aria-label={ariaLabel}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            wrap="off"
            className="relative col-start-1 row-start-1 m-0 h-full w-full resize-none overflow-hidden border-0 bg-transparent p-0 pr-10 pl-4 whitespace-pre text-transparent caret-[var(--accent)] outline-none selection:bg-accent/30 selection:text-transparent"
            style={{ font: 'inherit', lineHeight: 'inherit', tabSize: 2 }}
          />
        </div>
      </div>
    </div>
  )
}
