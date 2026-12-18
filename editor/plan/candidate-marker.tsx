import type { ReactElement } from 'react'
import type { ScreenPoint } from './viewport'

// The small dot marking where the authoring candidate sits, so a keyboard user can
// see where Enter will drop geometry.
export function CandidateDot({ screen }: { readonly screen: ScreenPoint }): ReactElement {
  return (
    <div
      className="plan-overlay__candidate"
      data-testid="plan-authoring-candidate"
      style={{ position: 'absolute', left: screen.x, top: screen.y }}
    />
  )
}
