import { useId, type ReactElement } from 'react'
import { Button } from '../design-system/button'

const DRAFTING_COLOR_CHECK_HINT = 'Drafting already shows paint at its swatch color.'

export interface ColorCheckToggleProps {
  colorCheck: boolean
  onColorCheckChange: (colorCheck: boolean) => void
  /** True in the drafting style, where paint already shows at its swatch color. */
  unavailable: boolean
}

/**
 * The neutral color-check toggle: pressed renders every surface under the white-balanced
 * reference tint (`NEUTRAL_REFERENCE_WHITE`) instead of the sun and sky colors, mirroring
 * the toolbar's pressed-button idiom. While unavailable it stays focusable and shows not
 * pressed; the parent swallows the change, so the stored value is untouched.
 */
export function ColorCheckToggle({
  colorCheck,
  onColorCheckChange,
  unavailable,
}: ColorCheckToggleProps): ReactElement {
  const hintId = useId()
  const handleClick = () => onColorCheckChange(!colorCheck)
  return (
    <div>
      <Button
        aria-pressed={colorCheck && !unavailable}
        aria-disabled={unavailable || undefined}
        aria-describedby={unavailable ? hintId : undefined}
        onClick={handleClick}
      >
        Color check
      </Button>
      <p>Renders the scene under a white-balanced reference light.</p>
      {/* A plain paragraph on purpose: the shared drafting notice (role="status") already announces the switch. */}
      {unavailable ? <p id={hintId}>{DRAFTING_COLOR_CHECK_HINT}</p> : null}
    </div>
  )
}
