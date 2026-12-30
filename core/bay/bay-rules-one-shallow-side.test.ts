import { describe, expect, it } from 'vitest'
import { setBay } from '../commands/handlers/bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  projectWithBays,
  refusalOf,
} from '../commands/handlers/bay-commands-test-support'
import type { Bay } from '../model/bay'
import { bayFromFaceMeasure, type TypedBayMeasure } from './bay-from-face-measure'
import { HOUSE_WALL_THICKNESS_MM as HOST } from './bay-house-test-support'
import { checkBaySize } from './bay-rules'
import { sampleBowBay, sampleBoxBay } from './bay-test-support'

const SOUTH_WALL = { start: { x: 0, y: 0 }, end: { x: 8000, y: 0 }, thickness: HOST }
const LEFT_TOO_SHALLOW = 'The left side of the bay must be at least 150 mm deep'
const RIGHT_TOO_SHALLOW = 'The right side of the bay must be at least 150 mm deep'
const BAY_TOO_SHALLOW = 'A bay must be at least 150 mm deep'

function refusal(bay: Bay): string | undefined {
  return checkBaySize(bay, SOUTH_WALL)
}

describe('the refusal of a bay with one side too shallow', () => {
  // The left side is the one at the left of a person in the room who faces the bay.
  it.each<{ side: Bay['side']; shallow: string; depth: number; endDepth: number; says: string }>([
    { side: 'positive', shallow: 'start', depth: 100, endDepth: 300, says: LEFT_TOO_SHALLOW },
    { side: 'positive', shallow: 'end', depth: 300, endDepth: 100, says: RIGHT_TOO_SHALLOW },
    { side: 'negative', shallow: 'start', depth: 100, endDepth: 300, says: RIGHT_TOO_SHALLOW },
    { side: 'negative', shallow: 'end', depth: 300, endDepth: 100, says: LEFT_TOO_SHALLOW },
  ])(
    'names that side, for the $shallow side of a bay on the $side side of its wall',
    ({ side, depth, endDepth, says }) => {
      expect(refusal(sampleBoxBay({ side, depth, endDepth }))).toBe(says)
    },
  )

  it('names no side when both sides are too shallow', () => {
    expect(refusal(sampleBoxBay({ depth: 100, endDepth: 120 }))).toBe(BAY_TOO_SHALLOW)
  })

  it('names no side of a bay with one depth, nor of a bow that carries a second one', () => {
    expect(refusal(sampleBoxBay({ depth: 100 }))).toBe(BAY_TOO_SHALLOW)
    expect(refusal(sampleBowBay({ depth: 100, endDepth: 300 }))).toBe(BAY_TOO_SHALLOW)
  })

  it('belongs to the rule on the depth when a command is refused', () => {
    const project = projectWithBays({ ground: [sampleBoxBay({ depth: 300 })] })
    const command = setBay(GROUND_FLOOR_ID, 'bay-1', { endDepth: 100 })

    const rejection = refusalOf(bayDispatcher(project), command)

    expect(rejection.rule).toBe('bay/depth')
    expectMessage(rejection, RIGHT_TOO_SHALLOW)
  })
})

describe('the refusal of a depth typed for a box bay with two depths', () => {
  // The left side of this bay is the one at the end of its wall, 200 mm deeper than the right side.
  const box = sampleBoxBay({ side: 'negative', depth: 450, endDepth: 650 })

  it.each<{ measure: TypedBayMeasure['measure']; value: number; says: string | undefined }>([
    { measure: 'depth', value: 400, says: undefined },
    { measure: 'depth', value: 300, says: RIGHT_TOO_SHALLOW },
    { measure: 'depth', value: 100, says: BAY_TOO_SHALLOW },
    { measure: 'depth', value: 0, says: BAY_TOO_SHALLOW },
    { measure: 'startSide', value: 0, says: RIGHT_TOO_SHALLOW },
    { measure: 'endSide', value: 100, says: LEFT_TOO_SHALLOW },
    { measure: 'endSide', value: 0, says: LEFT_TOO_SHALLOW },
  ])('is "$says" for $value typed as $measure', ({ measure, value, says }) => {
    expect(refusal(bayFromFaceMeasure(box, HOST, { face: 'outer', measure, value }))).toBe(says)
  })

  it('names the side of a bay with one depth whose length is typed as 0', () => {
    const level = sampleBoxBay({ side: 'negative' })
    const typed = { face: 'outer', measure: 'startSide', value: 0 } as const

    expect(refusal(bayFromFaceMeasure(level, HOST, typed))).toBe(RIGHT_TOO_SHALLOW)
  })
})
