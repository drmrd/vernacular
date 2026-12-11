import { useSetting } from '../../bridge'
import { Button, useFocusTrap } from '../design-system'
import { OPEN_IN_DRAFTING_SETTING } from '../environment/open-in-drafting-setting'
import './settings-dialog.css'

interface SettingsDialogProps {
  open: boolean
  onClose: () => void
}

export function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  if (!open) {
    return null
  }
  return <SettingsPanel onClose={onClose} />
}

// Mounted only while the dialog is open, because the focus trap arms in a mount
// effect: a component that stayed mounted would never re-arm it for a later opening.
function SettingsPanel({ onClose }: Pick<SettingsDialogProps, 'onClose'>) {
  const dialogRef = useFocusTrap<HTMLDivElement>()
  const [openInDrafting, setOpenInDrafting] = useSetting(OPEN_IN_DRAFTING_SETTING)
  return (
    <div
      ref={dialogRef}
      className="settings-dialog__backdrop"
      // The keystroke stops here so it does not also reach the editor behind the
      // dialog, which reads Escape as deselect.
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-dialog-title"
        className="settings-dialog"
      >
        <h2 id="settings-dialog-title" className="settings-dialog__title">
          Settings
        </h2>
        <label className="settings-dialog__choice">
          <input
            type="checkbox"
            checked={openInDrafting}
            onChange={(event) => setOpenInDrafting(event.target.checked)}
          />
          Open the 3D view in drafting
        </label>
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  )
}
