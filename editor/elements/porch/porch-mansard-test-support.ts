// editor/elements/porch/porch-mansard-test-support.ts
import { screen } from '@testing-library/react'
import type { EditorSession } from '../../../bridge'
import type { Porch } from '../../../core'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { storedPorch } from './porch-inspector-test-support'

export const MANSARD_BREAK_HEIGHT_MM = 600
export const MANSARD_UPPER_PITCH = 0.25
const MANSARD_LOWER_PITCH = 3
const MANSARD_OVERHANG_MM = 60

/** A fresh sample porch with a mansard roof: a lower pitch of 3, one break at 600 mm, and a pitch of 0.25 above it. */
export function mansardPorch(): Porch {
  return samplePorch({
    roof: {
      pitch: MANSARD_LOWER_PITCH,
      overhang: MANSARD_OVERHANG_MM,
      profile: { breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: MANSARD_UPPER_PITCH }] },
    },
  })
}

/** The first break of the profile that the session stores on the porch roof. */
export function storedBreak(session: EditorSession) {
  return storedPorch(session)?.roof?.profile?.breaks[0]
}

/** Whether the field with the label comes after the other in the page, in document order. */
export function comesAfter(label: string, earlierLabel: string): boolean {
  const earlier = screen.getByLabelText(earlierLabel)
  const later = screen.getByLabelText(label)
  return Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING)
}

const DEGREES_PER_HALF_TURN = 180

/** The angle in degrees of a pitch given as rise over run, which is how a metric project types a pitch. */
export function degreesOf(pitch: number | undefined): number {
  return (Math.atan(pitch ?? Number.NaN) * DEGREES_PER_HALF_TURN) / Math.PI
}
