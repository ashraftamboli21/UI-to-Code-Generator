import { Accordion } from 'radix-ui'
import { Plus } from 'lucide-react'
import { SectionHeading } from '@/components/ui/misc'

const FAQS = [
  { q: 'How accurate is the generated code?', a: 'For clean screenshots, output typically lands within a few pixels of the source. Layout uses flexbox and responsive CSS so it stays clean and editable.' },
  { q: 'Which frameworks and styling options are supported?', a: 'React, Next.js (App Router), Vue 3, Angular, and plain HTML. Style with Tailwind CSS, CSS Modules, SCSS, or Styled Components, in TypeScript or JavaScript. You can switch at export time without regenerating.' },
  { q: 'Can I edit the code after it’s generated?', a: 'Yes. The playground includes a full editor with syntax highlighting, formatting, undo/redo, live preview, and error markers.' },
  { q: 'Do you train on my designs?', a: 'No. Uploaded designs are used only to generate your code and are never used to train shared models unless you explicitly opt in.' },
  { q: 'Can I use the output in commercial projects?', a: 'Absolutely. You own all code generated from your inputs, with no attribution required.' },
]

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-20 py-24 sm:py-32">
      <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
        <SectionHeading index="03" eyebrow="FAQ" title="Questions, answered." description="Common questions about converting screenshots into frontend code." />
        <Accordion.Root type="single" collapsible defaultValue="item-0" className="divide-y divide-line border-y border-line">
          {FAQS.map((f, i) => (
            <Accordion.Item key={f.q} value={`item-${i}`}>
              <Accordion.Header>
                <Accordion.Trigger className="group flex w-full items-center justify-between gap-6 py-5 text-left text-[15px] font-medium transition-colors hover:text-accent">
                  {f.q}
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-line transition-all duration-300 group-data-[state=open]:rotate-45 group-data-[state=open]:border-accent/50 group-data-[state=open]:bg-accent/10 group-data-[state=open]:text-accent">
                    <Plus className="size-3.5" />
                  </span>
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
                <p className="max-w-2xl pb-5 text-sm leading-7 text-muted">{f.a}</p>
              </Accordion.Content>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      </div>
    </section>
  )
}
