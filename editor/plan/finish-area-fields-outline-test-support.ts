// Test-only support for the fields of an outline: an invented wall on the right side beside the
// walls of the fixtures, the corners, and the helpers that read and drive the section.
import { screen } from '@testing-library/react'
import type { AlongRef, FinishRegionPart, HeightRef, OutlineCorner, WallFaceId } from '../../core'
import { areaOf, SOUTH, WALLS } from './finish-areas-section-fixtures-test-support'
import { renderAreas } from './finish-areas-section-test-support'

/** A wall that is seen on its right side, where the walls of the fixtures are seen on their left. */
export const ALCOVE: WallFaceId = { wallId: 'alcove', side: 'right' }

export const WALLS_OF_BOTH_SIDES = [...WALLS, { face: ALCOVE, name: 'Alcove wall', lengthMm: 4000 }]

export const corner = (
  [along, alongMm]: [AlongRef['from'], number],
  [up, upMm]: [HeightRef['from'], number],
): OutlineCorner => ({ along: { from: along, mm: alongMm }, up: { from: up, mm: upMm } })

export function outlineOn(face: WallFaceId, corners: readonly OutlineCorner[]): FinishRegionPart {
  return { kind: 'outline', wallId: face.wallId, side: face.side, corners }
}

const areasWith = (part: FinishRegionPart) => [areaOf('dado', 'Dado', part)]

/** The section with one area, "Dado", whose only part is an outline on the wall. */
export function renderOutline(corners: readonly OutlineCorner[], face: WallFaceId = SOUTH) {
  const rendered = renderAreas({
    areas: areasWith(outlineOn(face, corners)),
    walls: WALLS_OF_BOTH_SIDES,
    scopeHeightMm: 2400,
  })
  /** The parts that the last update holds. */
  const sentParts = (): readonly FinishRegionPart[] => {
    const parts = rendered.onUpdate.mock.calls.at(-1)?.[1].parts
    if (parts === undefined) throw new Error('no parts were sent')
    return parts
  }
  /** Shows the area as its owner does after it stored what was sent. */
  const follow = (): void => {
    const [part] = sentParts()
    rendered.showAgain({ areas: areasWith(part!), walls: WALLS_OF_BOTH_SIDES })
  }
  return { ...rendered, sentParts, follow }
}

export const distanceField = (name: string) =>
  screen.getByRole<HTMLInputElement>('textbox', { name })

export const originChoice = (name: string) =>
  screen.getByRole<HTMLSelectElement>('combobox', { name })
