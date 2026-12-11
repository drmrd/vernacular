import type { ReactElement } from 'react'

export const DRAFTING_NOTICE_ID = 'environment-drafting-notice'

const DRAFTING_NOTICE =
  'Drafting uses even light, so the time and cloud cover change nothing. Switch to Daylight to move the sun.'

/** The reason the time and cloud controls are unavailable while the style is drafting. */
export function DraftingNotice(): ReactElement {
  return (
    <p id={DRAFTING_NOTICE_ID} role="status" aria-live="polite">
      {DRAFTING_NOTICE}
    </p>
  )
}
