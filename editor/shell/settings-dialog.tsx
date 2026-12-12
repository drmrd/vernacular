import { useId } from 'react'
import { useSetting } from '../../bridge'
import { answerOnEscape, Button, DIALOG_SHADE_CLASS, useFocusTrap } from '../design-system'
import { OPEN_IN_DRAFTING_SETTING } from '../environment/open-in-drafting-setting'
import { ThemeToggle } from './theme-toggle'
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
  const titleId = useId()
  return (
    <div ref={dialogRef} className={DIALOG_SHADE_CLASS} onKeyDown={answerOnEscape(onClose)}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="settings-dialog">
        <h2 id={titleId} className="settings-dialog__title">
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
        <div className="settings-dialog__choice">
          <span aria-hidden="true">Theme</span>
          <ThemeToggle />
        </div>
        <Button onClick={onClose}>Close</Button>
      </div>
    </div>
  )
}
