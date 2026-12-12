import type { ReactElement } from 'react'

const DRAFTING_NOTICE =
  'Drafting uses even light, so the time and cloud cover change nothing. Switch to Daylight to move the sun.'

/** The reason the time and cloud controls are unavailable while the style is drafting. */
export function DraftingNotice({ id }: { id: string }): ReactElement {
  return (
    <p id={id} role="status" aria-live="polite">
      {DRAFTING_NOTICE}
    </p>
  )
}
