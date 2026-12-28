import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  upperWalls,
} from '../bay/bay-house-test-support'
import { boxRoof } from '../commands/testing/box-roof'
import { openingStoneStatesOfGraph } from '../index'
import type { OpeningStone } from '../index'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Floor, Opening, Wall } from '../model/types'
import { createPorch } from '../porch/create-porch'
import { createRoof } from '../roof/create-roof'
import {
  UPPER,
  cladding,
  graphOf,
  stateOf,
  stoneStory,
  storyPaint,
  windowWith,
} from './opening-stones-test-support'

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

function stonesOf(floors: Floor[], paint = stoneStory()): readonly OpeningStone[] {
  return stateOf(openingStoneStatesOfGraph(graphOf(houseProject(...floors)), paint)).stones
}

/** The stones of the sample window, which is 1000 wide from 900 to 2100 above the floor. */
function stonesUnder(roofs: Roof[], changes: Partial<Opening> = {}): readonly OpeningStone[] {
  const window = windowWith({ position: 4000, ...changes })
  return stonesOf([houseFloor([], { openings: [window], roofs })])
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

/** As the roof tools draw it: the outline, and so the plate line, on the outer faces of the walls. */
function roofFromTheOuterFaces(overhang = 400): Roof {
  const outer = { westMm: -75, southMm: -75, widthMm: 8150, depthMm: 6150 }
  return { ...boxRoof('roof', { ...outer, pitch: 0.5, overhang }), plateHeight: 2700 }
}

/** The same roof with a box gutter 100 deep on its south eave, of which the floor is at 2400. */
function roofWithASouthGutter(width: number): Roof {
  const roof = roofFromTheOuterFaces()
  const gutter = { kind: 'box' as const, width, depth: 100, liner: 'copper' as const }
  const outline = roof.outline.map((edge) =>
    edge.id === 'roof-south' ? { ...edge, gutter } : edge,
  )
  return { ...roof, outline }
}

/** A roof south of the house that ends against its wall at 681, below the sill. */
function leanToBelowTheWindow(): Roof {
  return createRoof({
    id: 'lean-to',
    edges: [
      { id: 'lean-to-south', start: { x: 1000, y: -1600 } },
      { id: 'lean-to-east', start: { x: 7000, y: -1600 } },
      { id: 'lean-to-wall', start: { x: 7000, y: -75 }, kind: 'abutting' },
      { id: 'lean-to-west', start: { x: 1000, y: -75 } },
    ],
    pitch: 0.25,
    overhang: 400,
    plateHeight: 300,
  })
}

describe('the stones of a window under a roof that starts at the outer face of its wall', () => {
  /** A head at 2500, so the lintel reaches the 2700 top of the wall. */
  const HIGH = { height: 1600 }

  it.each([
    { hostWallId: 'south', position: 4000 },
    { hostWallId: 'north', position: 4000 },
    { hostWallId: 'east', position: 3000 },
  ])('end under the roof over the front of the lintel on the $hostWallId wall', (place) => {
    // The front is 20 out from the plate line, and the roof falls 1 in 2.
    const stones = stonesUnder([roofFromTheOuterFaces()], { ...HIGH, ...place })

    expect(heightsOf(stones)).toEqual([SILL, ['lintel', 2500, 2690]])
  })

  it('end at the floor of a box gutter over the lintel', () => {
    const stones = stonesUnder([roofWithASouthGutter(400)], { height: 1335 })

    expect(heightsOf(stones)).toEqual([SILL, ['lintel', 2235, 2400]])
  })

  it('have no lintel where a box gutter leaves less than half of it', () => {
    const stones = stonesUnder([roofWithASouthGutter(400)], { height: 1450 })

    expect(heightsOf(stones)).toEqual([SILL])
  })

  it('end under the sheet where the box gutter lies farther out than the lintel', () => {
    const stones = stonesUnder([roofWithASouthGutter(200)], HIGH)

    expect(heightsOf(stones)).toEqual([SILL, ['lintel', 2500, 2690]])
  })

  it('are as in a plain wall where the roof has no overhang to reach over them', () => {
    const stones = stonesUnder([roofFromTheOuterFaces(0)], HIGH)

    expect(heightsOf(stones)).toEqual([SILL, ['lintel', 2500, 2700]])
  })

  it('stand whole above a lean-to roof that ends against the wall below them', () => {
    const stones = stonesUnder([leanToBelowTheWindow()])

    expect(heightsOf(stones)).toEqual([SILL, ['lintel', 2100, 2303]])
  })
})

/** A roof from the outer faces of the walls over the east end of the house only. */
function roofOverTheEastEnd(): Roof {
  const end = { westMm: 4500, southMm: -75, widthMm: 3575, depthMm: 6150 }
  return { ...boxRoof('roof', { ...end, pitch: 0.5, overhang: 400 }), plateHeight: 2700 }
}

describe('the stones of a window in a wall that a roof passes over at one end only', () => {
  it.each([
    { where: 'under the roof', position: 6300, lintelTop: 2690 },
    { where: 'clear of the roof', position: 2000, lintelTop: 2700 },
  ])('end at $lintelTop $where', ({ position, lintelTop }) => {
    const stones = stonesUnder([roofOverTheEastEnd()], { height: 1600, position })

    expect(heightsOf(stones)).toEqual([SILL, ['lintel', 2500, lintelTop]])
  })
})

/** The floor above the ground floor of the house, which stands on its 2700 walls. */
function upperFloor(changes: Partial<Floor>): Floor {
  return houseFloor([], { id: UPPER, elevation: 2700, walls: [], ...changes })
}

describe('the stones of a window and a roof of another story', () => {
  it('end under a roof of the story above, at the height of that floor and its plate', () => {
    const window = windowWith({ position: 4000, height: 1600 })
    const roof = { ...roofFromTheOuterFaces(), plateHeight: 10, pitch: 1 }

    const stones = stonesOf([houseFloor([], { openings: [window] }), upperFloor({ roofs: [roof] })])

    expect(heightsOf(stones)).toEqual([SILL, ['lintel', 2500, 2690]])
  })

  it('are as in a plain wall above a roof of the story below', () => {
    const window = windowWith({ hostWallId: 'upper-south', position: 4000 })
    const floors = [
      houseFloor([], { roofs: [roofFromTheOuterFaces()] }),
      upperFloor({ walls: upperWalls(), openings: [window] }),
    ]

    const stones = stonesOf(floors, storyPaint(cladding('coursed-stone'), UPPER))

    expect(heightsOf(stones)).toEqual([SILL, ['lintel', 2100, 2303]])
  })
})

/**
 * A porch that wraps the south east corner of the house. Its roof ends against the south wall and
 * the east wall, and the low eave of each arm runs past the line of the other wall.
 */
function porchAroundTheSouthEastCorner(plateHeight: number): Porch {
  return createPorch({
    id: 'porch',
    edges: [
      { id: 'porch-south', start: { x: 1000, y: -1600 } },
      { id: 'porch-east', start: { x: 9600, y: -1600 } },
      { id: 'porch-north', start: { x: 9600, y: 5000 } },
      { id: 'porch-east-wall', start: { x: 8075, y: 5000 }, kind: 'attached' },
      { id: 'porch-south-wall', start: { x: 8075, y: -75 }, kind: 'attached' },
      { id: 'porch-west', start: { x: 1000, y: -75 } },
    ],
    deckDrop: 150,
    plateHeight,
    roof: { pitch: 0.25, overhang: 300 },
  })
}

/** The walls of the house with the south wall run on past the corner, under the east arm. */
function wallsWithTheSouthWallRunOn(): Wall[] {
  const south = houseWall('south', { x: 0, y: 0 }, { x: 9000, y: 0 })
  return houseWalls().map((wall) => (wall.id === south.id ? south : wall))
}

describe.each([
  { porch: 'below the sill', plateHeight: 400 },
  { porch: 'above the sill', plateHeight: 1900 },
])(
  'the stones of a window by a porch $porch that wraps a corner of the house',
  ({ plateHeight }) => {
    it.each([
      { where: 'on the south wall', hostWallId: 'south', position: 4000, walls: houseWalls() },
      { where: 'on the east wall', hostWallId: 'east', position: 3000, walls: houseWalls() },
      {
        where: 'on a south wall that runs on under the other arm',
        hostWallId: 'south',
        position: 4000,
        walls: wallsWithTheSouthWallRunOn(),
      },
    ])('are as in a plain wall $where', ({ hostWallId, position, walls }) => {
      const openings = [windowWith({ hostWallId, position })]
      const porches = [porchAroundTheSouthEastCorner(plateHeight)]

      const stones = stonesOf([houseFloor([], { walls, openings, porches })])

      expect(heightsOf(stones)).toEqual([SILL, ['lintel', 2100, 2303]])
    })
  },
)
