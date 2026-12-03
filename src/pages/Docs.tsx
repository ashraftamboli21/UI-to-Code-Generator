import { Check, Copy, FileArchive, ImageUp, Keyboard, MessageSquareText, PenTool } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { CodeBlock } from '@/components/editor/CodeBlock'
import { FigmaIcon } from '@/components/ui/brand-icons'
import { Button } from '@/components/ui/button'
import { Badge, Eyebrow } from '@/components/ui/misc'
import { Segmented } from '@/components/ui/segmented'
import type { Lang } from '@/lib/highlight'
import { openUI } from '@/lib/store'
import { cn, copyText } from '@/lib/utils'

const SECTIONS = [
  { id: 'introduction', label: 'Introduction' },
  { id: 'quickstart', label: 'Quickstart' },
  { id: 'inputs', label: 'Input types' },
  { id: 'configuration', label: 'Configuration' },
  { id: 'export', label: 'Exporting' },
  { id: 'api', label: 'API reference' },
  { id: 'shortcuts', label: 'Keyboard shortcuts' },
]

function DocCode({ code, lang, title }: { code: string; lang: Lang; title?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-line bg-code">
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5">
        <span className="font-mono text-[11px] text-subtle">{title ?? lang}</span>
        <Button
          size="xs"
          variant="ghost"
          aria-label="Copy code"
          onClick={async () => {
            if (!(await copyText(code))) return toast.error('Couldn’t access the clipboard')
            setCopied(true)
            toast.success('Copied to clipboard')
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <CodeBlock code={code} lang={lang} lineNumbers={false} className="text-[12.5px]" />
    </div>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-b border-line py-12 first:pt-0 last:border-b-0">
      <h2 className="text-2xl font-semibold tracking-tight">
        <a href={`#${id}`} className="group">
          {title}
          <span className="ml-2 text-subtle opacity-0 transition-opacity group-hover:opacity-100">#</span>
        </a>
      </h2>
      <div className="mt-4 space-y-4 text-[15px] leading-7 text-muted [&_strong]:text-fg">{children}</div>
    </section>
  )
}

const API = {
  curl: {
    lang: 'bash' as Lang,
    code: `curl https://api.frameshift.dev/v1/generations \\
  -H "Authorization: Bearer $FRAMESHIFT_API_KEY" \\
  -F "image=@./dashboard.png" \\
  -F "framework=react" \\
  -F "styling=tailwind" \\
  -F "language=ts"`,
  },
  node: {
    lang: 'ts' as Lang,
    code: `import { Frameshift } from '@frameshift/sdk'

const client = new Frameshift({ apiKey: process.env.FRAMESHIFT_API_KEY })

const generation = await client.generations.create({
  input: { type: 'figma', url: 'https://www.figma.com/design/…' },
  output: { framework: 'next', styling: 'tailwind', language: 'ts' },
})

for (const file of generation.files) {
  console.log(file.path, file.content.length)
}`,
  },
  response: {
    lang: 'json' as Lang,
    code: `{
  "id": "gen_8kq2x91",
  "status": "succeeded",
  "duration_ms": 5820,
  "files": [
    { "path": "src/components/Hero.tsx", "bytes": 1824 },
    { "path": "src/components/Pricing.tsx", "bytes": 2410 }
  ],
  "credits_used": 1
}`,
  },
}

export default function Docs() {
  const [active, setActive] = useState('introduction')
  const [apiTab, setApiTab] = useState<'curl' | 'node'>('curl')

  useEffect(() => {
    const els = SECTIONS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[]
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-80px 0px -65% 0px' },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)_200px]">
      <aside className="hidden lg:block">
        <nav aria-label="Documentation" className="sticky top-24">
          <p className="font-mono text-[11px] tracking-wider text-subtle uppercase">Guide</p>
          <ul className="mt-3 space-y-0.5 border-l border-line">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  aria-current={active === s.id ? 'location' : undefined}
                  className={cn('-ml-px block border-l py-1.5 pl-4 text-sm transition-colors', active === s.id ? 'border-accent text-fg' : 'border-transparent text-muted hover:border-line-strong hover:text-fg')}
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      <article className="min-w-0 max-w-3xl">
        <Eyebrow>Documentation</Eyebrow>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight">Frameshift docs</h1>
        <p className="mt-3 mb-12 text-lg text-muted">Everything you need to turn designs into production frontend code.</p>

        <Section id="introduction" title="Introduction">
          <p>
            Frameshift converts <strong>screenshots, Figma frames, hand-drawn sketches, and plain-language prompts</strong> into clean, componentized frontend code. Output uses flexbox and grid — never absolute positioning — so it stays editable and responsive.
          </p>
          <p>Every project lives in the playground, where you can preview it across devices, inspect elements, and edit the generated code directly.</p>
        </Section>

        <Section id="quickstart" title="Quickstart">
          <ol className="space-y-3">
            {[
              ['Add an input', 'Drop a screenshot on the upload studio, paste one with ⌘V, import a Figma link, sketch, or describe your UI.'],
              ['Pick your stack', 'Choose a framework, styling approach, language, and whether output should be responsive and split into components.'],
              ['Generate & refine', 'Open the project in the playground to preview across devices and edit the code directly.'],
              ['Export', 'Download a ZIP, copy the source, push to GitHub, or open it in CodeSandbox or StackBlitz.'],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-line font-mono text-xs text-fg">{i + 1}</span>
                <span>
                  <strong>{t}.</strong> {d}
                </span>
              </li>
            ))}
          </ol>
          <DocCode title="Run an exported project" lang="bash" code={`unzip aurora.zip && cd aurora\npnpm install\npnpm dev`} />
          <Button asChild variant="primary" size="sm">
            <Link to="/playground">Open the playground</Link>
          </Button>
        </Section>

        <Section id="inputs" title="Input types">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: <ImageUp className="size-4" />, t: 'Screenshot', d: 'PNG, JPG, SVG, or WebP up to 10 MB. Higher resolution improves text and spacing accuracy.' },
              { icon: <FigmaIcon className="h-4 w-3" />, t: 'Figma', d: 'Paste a file or frame link shared as “Anyone with the link”. Auto-layout maps to flexbox.' },
              { icon: <PenTool className="size-4" />, t: 'Sketch', d: 'Draw boxes and lines on the canvas, or upload a photo of a paper wireframe.' },
              { icon: <MessageSquareText className="size-4" />, t: 'Prompt', d: 'Describe sections, brand name, and colors. Mentioning a color sets the accent.' },
            ].map((c) => (
              <div key={c.t} className="rounded-xl border border-line bg-surface p-4">
                <span className="flex size-8 items-center justify-center rounded-lg border border-line text-accent">{c.icon}</span>
                <p className="mt-3 text-sm font-semibold text-fg">{c.t}</p>
                <p className="mt-1 text-sm leading-6">{c.d}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="configuration" title="Configuration">
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-surface-2/50 text-xs text-subtle">
                <tr>
                  <th className="px-4 py-2 font-medium">Option</th>
                  <th className="px-4 py-2 font-medium">Values</th>
                  <th className="px-4 py-2 font-medium">Default</th>
                </tr>
              </thead>
              <tbody className="[&_td]:px-4 [&_td]:py-2.5 [&_tr]:border-b [&_tr]:border-line/60 [&_tr:last-child]:border-0">
                <tr>
                  <td className="font-mono text-xs text-fg">framework</td>
                  <td>react · next · vue · angular · html</td>
                  <td className="font-mono text-xs">react</td>
                </tr>
                <tr>
                  <td className="font-mono text-xs text-fg">styling</td>
                  <td>tailwind · css · scss · styled</td>
                  <td className="font-mono text-xs">tailwind</td>
                </tr>
                <tr>
                  <td className="font-mono text-xs text-fg">language</td>
                  <td>ts · js</td>
                  <td className="font-mono text-xs">ts</td>
                </tr>
                <tr>
                  <td className="font-mono text-xs text-fg">responsive</td>
                  <td>Generate sm / md / lg breakpoints</td>
                  <td className="font-mono text-xs">true</td>
                </tr>
                <tr>
                  <td className="font-mono text-xs text-fg">components</td>
                  <td>One file per section vs. a single file</td>
                  <td className="font-mono text-xs">true</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            <Badge tone="warning">Note</Badge> Styled Components is available for React and Next.js. Angular output is always TypeScript.
          </p>
        </Section>

        <Section id="export" title="Exporting">
          <p>
            Open <strong>Export</strong> in the playground (or press ⌘E). You can change the framework and styling at export time — the project is regenerated for the selected target, and you can exclude individual files.
          </p>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm">
            <FileArchive className="size-4 text-accent" /> ZIP archives are built entirely in your browser — your code never leaves the device.
          </div>
        </Section>

        <Section id="api" title="API reference">
          <p>
            Automate generations from CI, scripts, or your own tools. Authenticate with a bearer token from <strong>Dashboard → Settings → API keys</strong>.
          </p>
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs">
              <Badge tone="success">POST</Badge> /v1/generations
            </span>
            <Segmented
              label="Example language"
              layoutId="api-tab"
              size="sm"
              value={apiTab}
              onChange={setApiTab}
              items={[
                { value: 'curl', label: 'cURL' },
                { value: 'node', label: 'Node.js' },
              ]}
            />
          </div>
          <DocCode lang={API[apiTab].lang} code={API[apiTab].code} title={apiTab === 'curl' ? 'Request' : 'generate.ts'} />
          <DocCode lang="json" code={API.response.code} title="Response · 200 OK" />
        </Section>

        <Section id="shortcuts" title="Keyboard shortcuts">
          <p>Press ? anywhere (outside a text field) to see every shortcut, or open the command menu with ⌘K.</p>
          <Button variant="secondary" size="sm" onClick={() => openUI('shortcuts')}>
            <Keyboard className="size-4" /> View all shortcuts
          </Button>
        </Section>
      </article>

      <aside className="hidden lg:block">
        <div className="sticky top-24 rounded-2xl border border-line bg-surface p-4 text-sm">
          <p className="font-medium">Need help?</p>
          <p className="mt-1 text-xs leading-5 text-muted">Open a project in the playground, or browse templates for a head start.</p>
          <Button asChild size="xs" variant="secondary" className="mt-3">
            <Link to="/templates">Browse templates</Link>
          </Button>
        </div>
      </aside>
    </div>
  )
}
