import { useId, type ReactElement, type RefObject } from 'react'
import { Button } from '../../design-system'

// Enter and Space click a button with no click count; a pointer click counts from one.
const KEYBOARD_CLICK_COUNT = 0

export interface AddPorchPartButtonProps {
  label: string
  /** Why nothing can be added now, which makes the button unavailable. */
  unavailableReason: string | undefined
  /** A click with a pointer. */
  onPointerPress: () => void
  /** A press from the keyboard. */
  onKeyboardPress: () => void
  buttonRef?: RefObject<HTMLButtonElement | null>
}

/** A button that adds a part to the porch. It stays in the tab order, with the reason, while it cannot. */
export function AddPorchPartButton({
  label,
  unavailableReason,
  onPointerPress,
  onKeyboardPress,
  buttonRef,
}: AddPorchPartButtonProps): ReactElement {
  const reasonId = useId()
  const isUnavailable = unavailableReason !== undefined
  return (
    <>
      <Button
        ref={buttonRef}
        aria-disabled={isUnavailable ? true : undefined}
        aria-describedby={isUnavailable ? reasonId : undefined}
        // A held Enter clicks once for each repeat; stopping the repeat keeps it from adding more.
        onKeyDown={(event) => event.repeat && event.key === 'Enter' && event.preventDefault()}
        onClick={(event) => {
          if (isUnavailable) return
          if (event.detail === KEYBOARD_CLICK_COUNT) onKeyboardPress()
          else onPointerPress()
        }}
      >
        {label}
      </Button>
      {isUnavailable && <p id={reasonId}>{unavailableReason}</p>}
    </>
  )
}
