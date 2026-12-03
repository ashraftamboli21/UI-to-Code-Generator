import { CodeXml, FileBraces, FileCode, FileText, Hash, Palette } from 'lucide-react'
import { cn } from '@/lib/utils'

export function FileIcon({ path, className }: { path: string; className?: string }) {
  const ext = path.split('.').pop() ?? ''
  const cls = cn('size-3.5 shrink-0', className)
  if (ext === 'tsx' || ext === 'jsx') return <FileCode className={cn(cls, 'text-sky-400')} />
  if (ext === 'ts' || ext === 'mjs') return <FileCode className={cn(cls, 'text-blue-400')} />
  if (ext === 'js') return <FileCode className={cn(cls, 'text-yellow-400')} />
  if (ext === 'vue') return <FileCode className={cn(cls, 'text-emerald-400')} />
  if (ext === 'css') return <Hash className={cn(cls, 'text-violet-400')} />
  if (ext === 'scss') return <Palette className={cn(cls, 'text-pink-400')} />
  if (ext === 'html') return <CodeXml className={cn(cls, 'text-orange-400')} />
  if (ext === 'json') return <FileBraces className={cn(cls, 'text-amber-400')} />
  return <FileText className={cn(cls, 'text-subtle')} />
}
