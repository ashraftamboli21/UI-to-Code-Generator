import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router'
import { Modal } from '@/components/ui/dialog'
import { openUI, useStore } from '@/lib/store'
import { UploadStudio } from './UploadStudio'

export function NewProjectDialog() {
  const open = useStore((s) => s.ui.newProject)
  const navigate = useNavigate()
  return (
    <Modal
      open={open}
      onOpenChange={(o) => openUI('newProject', o)}
      title="New project"
      description="Upload or paste a UI screenshot to generate code."
      icon={<Plus className="size-4" />}
      className="max-w-5xl"
    >
      {open && (
        <UploadStudio
          compact
          onDone={() => {
            openUI('newProject', false)
            navigate('/playground')
          }}
        />
      )}
    </Modal>
  )
}
