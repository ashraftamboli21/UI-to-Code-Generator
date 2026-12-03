import { FileText, ShieldCheck } from 'lucide-react'
import { Modal } from '@/components/ui/dialog'

export type LegalDoc = 'privacy' | 'terms'

const CONTENT: Record<LegalDoc, { title: string; updated: string; sections: { h: string; p: string }[] }> = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated March 1, 2025',
    sections: [
      { h: 'What we collect', p: 'Account details you provide (name, email), designs and prompts you submit for generation, and anonymous usage metrics that help us improve output quality.' },
      { h: 'How designs are used', p: 'Uploaded screenshots, Figma frames, and sketches are processed only to generate your code. They are never used to train shared models without explicit opt-in.' },
      { h: 'Retention', p: 'Projects remain in your workspace until you delete them. Deleted projects and their source designs are purged from our systems within 30 days.' },
      { h: 'Your rights', p: 'You can export or delete your data at any time from the dashboard, or contact privacy@frameshift.dev for assistance.' },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'Last updated March 1, 2025',
    sections: [
      { h: 'Your code is yours', p: 'You own all code generated from your inputs and may use it in personal and commercial projects without attribution.' },
      { h: 'Acceptable use', p: 'Only upload designs you have rights to. Do not use the service to replicate trademarked interfaces with intent to deceive.' },
      { h: 'Availability', p: 'Generated output is provided as-is; review code before deploying to production.' },
    ],
  },
}

export function LegalDialog({ doc, onClose }: { doc: LegalDoc | null; onClose: () => void }) {
  const content = doc ? CONTENT[doc] : CONTENT.privacy
  return (
    <Modal
      open={!!doc}
      onOpenChange={(o) => !o && onClose()}
      title={content.title}
      description={content.updated}
      icon={doc === 'terms' ? <FileText className="size-4" /> : <ShieldCheck className="size-4" />}
      className="max-w-xl"
    >
      <div className="space-y-5 px-5 py-5">
        {content.sections.map((s) => (
          <section key={s.h}>
            <h3 className="text-sm font-semibold">{s.h}</h3>
            <p className="mt-1 text-sm leading-6 text-muted">{s.p}</p>
          </section>
        ))}
      </div>
    </Modal>
  )
}
