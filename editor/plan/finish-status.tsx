import type { ReactElement } from 'react'
import './finish-section.css'

/** The status line of a Finish section. An empty text leaves the element on the page. */
export function FinishStatus({ text }: { text: string }): ReactElement {
  return (
    <p role="status" className="finish-section__hint finish-section__status">
      {text}
    </p>
  )
}
