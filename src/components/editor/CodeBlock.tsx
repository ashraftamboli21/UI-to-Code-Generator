import { memo, useMemo } from 'react'
import { tokenLines, type Lang, type Token } from '@/lib/highlight'
import { cn } from '@/lib/utils'

export function Tokens({ tokens }: { tokens: Token[] }) {
  return (
    <>
      {tokens.map((t, j) =>
        t.t ? (
          <span key={j} className={`tok-${t.t}`}>
            {t.v}
          </span>
        ) : (
          t.v
        ),
      )}
    </>
  )
}

export const CodeBlock = memo(function CodeBlock({
  code,
  lang,
  lineNumbers = true,
  className,
  highlightLines,
  caret,
  dimAfter,
}: {
  code: string
  lang: Lang
  lineNumbers?: boolean
  className?: string
  highlightLines?: Set<number>
  caret?: boolean
  dimAfter?: number
}) {
  const lines = useMemo(() => tokenLines(code, lang), [code, lang])
  return (
    <pre
      className={cn('overflow-auto font-mono text-[12.5px] leading-5 text-[var(--tok-plain)] scrollbar-thin [font-variant-ligatures:none]', className)}
    >
      <code className="block w-max min-w-full py-3">
        {lines.map((toks, i) => (
          <div
            key={i}
            className={cn(
              'flex pr-6 transition-colors duration-300',
              lineNumbers ? 'pl-3' : 'pl-4',
              highlightLines?.has(i + 1) && 'bg-accent/12',
              dimAfter !== undefined && i + 1 > dimAfter && 'opacity-35',
            )}
          >
            {lineNumbers && <span className="w-9 shrink-0 pr-4 text-right text-subtle/55 select-none tabular-nums">{i + 1}</span>}
            <span className="whitespace-pre">
              <Tokens tokens={toks} />
              {caret && i === lines.length - 1 && (
                <span aria-hidden className="ml-px inline-block h-4 w-[2px] translate-y-[3px] animate-caret bg-accent" />
              )}
              {'\u200b'}
            </span>
          </div>
        ))}
      </code>
    </pre>
  )
})
