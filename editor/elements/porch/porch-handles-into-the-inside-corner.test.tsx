import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createEmptyProject,
  createFloor,
  porchPlacement,
  type Point,
  type Porch,
} from '../../../core'
import { GROUND_FLOOR_ID, lShapedWalls, planNotice } from '../roof/roof-tool-test-support'
import { pressOnHandle } from './porch-handle-keys-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const INSIDE_THE_HOUSE = 'A porch cannot stand inside the house'
// The notch of the invented L-shaped story lies east of the face of the wing wall (x = 4100) and
// north of the face of the arm wall (y = 3100); this porch fills the notch from both faces.
const INSIDE_CORNER_PORCH: readonly Point[] = [
  { x: 4100, y: 3100 },
  { x: 7000, y: 3100 },
  { x: 7000, y: 5000 },
  { x: 4100, y: 5000 },
]
const SOUTHWEST_CORNER: Point = { x: 4100, y: 3100 }
const SOUTHWEST_CORNER_INTO_BOTH_WALLS: Point = { x: 3500, y: 2500 }

function porchInTheInsideCorner(): Porch {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND_FLOOR_ID, walls: lShapedWalls() })]
  const placement = porchPlacement(project, GROUND_FLOOR_ID, INSIDE_CORNER_PORCH)
  if (!('porch' in placement)) throw new Error(`The porch was refused: ${placement.refusal}`)
  return placement.porch
}

describe('a handle of a porch in the inside corner of an L-shaped house', () => {
  it('refuses a drag of the corner into both walls, saying why, and keeps the porch', () => {
    const mounted = mountSelectedPorch(porchInTheInsideCorner(), { walls: lShapedWalls() })
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()

    mounted.pressDown(SOUTHWEST_CORNER)
    mounted.dragTo(SOUTHWEST_CORNER_INTO_BOTH_WALLS)
    mounted.release(SOUTHWEST_CORNER_INTO_BOTH_WALLS)

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('refuses an arrow key that moves the side on the wing wall into the wing', async () => {
    const mounted = mountSelectedPorch(porchInTheInsideCorner(), { walls: lShapedWalls() })
    const before = structuredClone(mounted.storedPorch()!)

    await pressOnHandle('West edge', 'ArrowLeft')

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('refuses an arrow key that moves the side on the arm wall into the arm', async () => {
    const mounted = mountSelectedPorch(porchInTheInsideCorner(), { walls: lShapedWalls() })
    const before = structuredClone(mounted.storedPorch()!)

    await pressOnHandle('South edge', 'ArrowDown')

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    expect(mounted.session.canUndo()).toBe(false)
  })
})
