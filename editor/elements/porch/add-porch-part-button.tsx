import { useId, type ReactElement, type RefObject } from 'react'
import { Button } from '../../design-system'
import { isActivationKey } from '../../plan/activation-keys'
import { ARMED_TOOL_CONTROL_ATTRIBUTE } from '../../plan/keyboard-guard'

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
  /**
   * Whether the tool the button arms is armed, which presses the button and leaves Enter and Space
   * to the tool. Absent: the button arms no tool.
   */
  armed?: boolean | undefined
}

/** A button that adds a part to the porch. It stays in the tab order, with the reason, while it cannot. */
export function AddPorchPartButton({
  label,
  unavailableReason,
  onPointerPress,
  onKeyboardPress,
  buttonRef,
  armed,
}: AddPorchPartButtonProps): ReactElement {
  const reasonId = useId()
  const isUnavailable = unavailableReason !== undefined
  return (
    <>
      <Button
        ref={buttonRef}
        aria-pressed={armed}
        {...(armed !== undefined && { [ARMED_TOOL_CONTROL_ATTRIBUTE]: '' })}
        aria-disabled={isUnavailable ? true : undefined}
        aria-describedby={isUnavailable ? reasonId : undefined}
        // A held Enter clicks once for each repeat, and a held Space on an armed button reaches the
        // tool at each repeat; stopping the repeat keeps either from adding more.
        onKeyDown={(event) => event.repeat && isActivationKey(event) && event.preventDefault()}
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
