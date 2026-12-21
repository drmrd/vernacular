import type { ReactElement } from 'react'
import './porch-refusal-notice.css'

export interface PorchRefusalNoticeProps {
  /** The sentence of the rule that refused the press. */
  message: string
}

/** Tells why a press was refused, and stays in view at the bottom of the scrolling panel. */
export function PorchRefusalNotice({ message }: PorchRefusalNoticeProps): ReactElement {
  return (
    <p role="alert" className="porch-refusal-notice">
      {message}
    </p>
  )
}
