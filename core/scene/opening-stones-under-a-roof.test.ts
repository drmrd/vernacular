import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject } from '../bay/bay-house-test-support'
import { boxRoof } from '../commands/testing/box-roof'
import { openingStoneStatesOfGraph } from '../index'
import type { OpeningStone } from '../index'
import type { Roof } from '../model/roof'
import type { Opening } from '../model/types'
import { graphOf, stateOf, stoneStory, windowWith } from './opening-stones-test-support'

/** The house is 8000 by 6000 with walls 150 thick and 2700 high, so their outer faces are 75 out. */
const HOUSE = { widthMm: 8000, depthMm: 6000 }

/** A hip roof on the center lines of the walls, so it falls outward across each of them. */
function roofAt(plateHeight: number, pitch = 0.5): Roof {
  return { ...boxRoof('roof', { ...HOUSE, pitch }), plateHeight }
}

/** A roof that rises along the east wall from the south: the wall top slopes along its window. */
function roofThatRisesAlongTheEastWall(plateHeight: number): Roof {
  const roof = roofAt(plateHeight)
  const rakes = ['roof-east', 'roof-west']
  const outline = roof.outline.map((edge) =>
    rakes.includes(edge.id) ? { ...edge, kind: 'gable' as const } : edge,
  )
  return { ...roof, outline }
}

/** The stones of the sample window, which is 1000 wide from 900 to 2100 above the floor. */
function stonesUnder(roofs: Roof[], changes: Partial<Opening> = {}): readonly OpeningStone[] {
  const window = windowWith({ position: 4000, ...changes })
  const project = houseProject(houseFloor([], { openings: [window], roofs }))
  return stateOf(openingStoneStatesOfGraph(graphOf(project), stoneStory())).stones
}

const heightsOf = (stones: readonly OpeningStone[]) =>
  stones.map(({ part, up }) => [part, Number(up.min.toFixed(1)), Number(up.max.toFixed(1))])

const SILL = ['sill', 765, 900]

describe('the stones of a window in a wall that a roof cuts', () => {
  it('are as in a plain wall where the roof passes over them', () => {
    expect(heightsOf(stonesUnder([roofAt(2600)]))).toEqual([SILL, ['lintel', 2100, 2303]])
  })

  it('end under the roof over the front of the lintel', () => {
    // The front is 95 out from the plate line, and the roof falls 1 in 2.
    expect(heightsOf(stonesUnder([roofAt(2300)]))).toEqual([SILL, ['lintel', 2100, 2252.5]])
  })

  it('end lower under a steeper roof', () => {
    expect(heightsOf(stonesUnder([roofAt(2300, 1)]))).toEqual([SILL, ['lintel', 2100, 2205]])
  })

  it('end at the lower end of the lintel where the top of the wall slopes along it', () => {
    // The lintel starts 600 before the center of the window, 1000 from the corner.
    const stones = stonesUnder([roofThatRisesAlongTheEastWall(1720)], {
      hostWallId: 'east',
      position: 1600,
    })

    expect(heightsOf(stones)).toEqual([SILL, ['lintel', 2100, 2220]])
  })

  it('have no lintel where less than half of it is left', () => {
    expect(heightsOf(stonesUnder([roofAt(2250)]))).toEqual([SILL, ['lintel', 2100, 2202.5]])
    expect(heightsOf(stonesUnder([roofAt(2248)]))).toEqual([SILL])
  })

  it('have no sill where the wall ends below the window', () => {
    expect(stonesUnder([roofAt(850)])).toEqual([])
  })
})
