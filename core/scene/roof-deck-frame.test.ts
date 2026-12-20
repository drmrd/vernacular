import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { createFloor } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { createRoof } from '../roof/create-roof'
import {
  gambrelDeckRoof,
  MANSARD_BREAK_HEIGHT_MM,
  MANSARD_LOWER_PITCH,
  MANSARD_PLATE_HEIGHT_MM,
  mansardDeckRoof,
  mansardRoof,
  SIDES,
} from '../roof/two-plane-roof-samples-test-support'
import { roofSceneNode, type RoofPlaneNode } from './roof-scene-node'
import type { SurfaceFrame, SurfacePoint } from './surface-frame'

const FRAME_DIGITS = 6
const CORNER_TOLERANCE_MM = 0.1
const OVERHANG_MM = 300
const DECK_HEIGHT_MM = MANSARD_PLATE_HEIGHT_MM + MANSARD_BREAK_HEIGHT_MM

const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2438 })

/**
 * The 10 m by 8 m sample rectangle turned so that its long side runs along (4, 3): the corner (x, y)
 * of the sample is x * (0.8, 0.6) + y * (-0.6, 0.8). Its first edge, from (0, 0) to (8000, 6000),
 * runs along (0.8, 0.6), and the inward normal of that edge is (-0.6, 0.8).
 */
const TURNED_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 8000, y: 6000 },
  { x: 3200, y: 12400 },
  { x: -4800, y: 6400 },
]
const ALONG = 0.8
const ACROSS = 0.6
/** The deck of the turned sample, by the (u, v) of its corners: the corners of the unturned deck. */
const UNTURNED_DECK_CORNERS: [u: number, v: number][] = [
  [1000, 1000],
  [9000, 1000],
  [9000, 7000],
  [1000, 7000],
]

const at = (x: number, y: number, height: number): SurfacePoint => ({ x, y, height })

function turnedDeckRoof(): Roof {
  return createRoof({
    id: 'turned-deck',
    edges: TURNED_CORNERS.map((start, index) => ({ id: `side-${index}`, start })),
    pitch: MANSARD_LOWER_PITCH,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: MANSARD_PLATE_HEIGHT_MM,
    profile: { breaks: [{ height: MANSARD_BREAK_HEIGHT_MM, pitchAbove: 0 }] },
  })
}

/** The gambrel deck roof with its outline started at the east gable end, so the first eave is the north one. */
function gambrelDeckStartedAtAGable(): Roof {
  const roof = gambrelDeckRoof()
  const east = roof.outline.findIndex(({ id }) => id === 'east')
  return { ...roof, outline: [...roof.outline.slice(east), ...roof.outline.slice(0, east)] }
}

function isDeck(plane: RoofPlaneNode): boolean {
  return 'deck' in plane && plane.deck === true
}

function deckOf(roof: Roof): RoofPlaneNode {
  const deck = roofSceneNode(roof, floor).planes.find(isDeck)
  if (deck === undefined) throw new Error(`no deck plane on roof ${roof.id}`)
  return deck
}

function expectPoint(actual: SurfacePoint, expected: SurfacePoint, digits = FRAME_DIGITS): void {
  expect(actual.x).toBeCloseTo(expected.x, digits)
  expect(actual.y).toBeCloseTo(expected.y, digits)
  expect(actual.height).toBeCloseTo(expected.height, digits)
}

function minus(a: SurfacePoint, b: SurfacePoint): SurfacePoint {
  return { x: a.x - b.x, y: a.y - b.y, height: a.height - b.height }
}

function dotOf(a: SurfacePoint, b: SurfacePoint): number {
  return a.x * b.x + a.y * b.y + a.height * b.height
}

function uOf(point: SurfacePoint, frame: SurfaceFrame): number {
  return dotOf(minus(point, frame.origin), frame.uAxis)
}

function vOf(point: SurfacePoint, frame: SurfaceFrame): number {
  return dotOf(minus(point, frame.origin), frame.vAxis)
}

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value]
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(numbersIn)
  return []
}

describe('the frame of the deck of a mansard', () => {
  it.each([
    ['a mansard', mansardDeckRoof()],
    ['a mansard with an overhang', mansardDeckRoof({ overhang: OVERHANG_MM })],
    ['a gambrel', gambrelDeckRoof()],
  ])(
    'runs along the south edge and up the plan, level at the deck height, for %s',
    (_name, roof) => {
      const { frame } = deckOf(roof)

      expectPoint(frame.origin, at(0, 0, DECK_HEIGHT_MM))
      expectPoint(frame.uAxis, at(1, 0, 0))
      expectPoint(frame.vAxis, at(0, 1, 0))
    },
  )

  it('measures u and v from the plan origin, so a deck point has its plan coordinates', () => {
    const { frame, pieces } = deckOf(mansardDeckRoof())

    expect(pieces.flat().length).toBeGreaterThan(0)
    for (const corner of pieces.flat()) {
      expect(uOf(corner, frame)).toBeCloseTo(corner.x, FRAME_DIGITS)
      expect(vOf(corner, frame)).toBeCloseTo(corner.y, FRAME_DIGITS)
    }
  })

  it('has no part up or down in either axis and holds every deck corner in its plane', () => {
    const { frame, pieces } = deckOf(mansardDeckRoof())

    expect(frame.uAxis.height).toBeCloseTo(0, FRAME_DIGITS)
    expect(frame.vAxis.height).toBeCloseTo(0, FRAME_DIGITS)
    for (const corner of pieces.flat()) {
      expect(Math.abs(corner.height - frame.origin.height)).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
    }
  })

  it('has finite numbers and unit axes at right angles with u then v turning counterclockwise', () => {
    for (const roof of [mansardDeckRoof(), gambrelDeckRoof(), turnedDeckRoof()]) {
      const { frame } = deckOf(roof)

      expect(numbersIn(frame).filter((number) => !Number.isFinite(number))).toStrictEqual([])
      expect(dotOf(frame.uAxis, frame.uAxis)).toBeCloseTo(1, FRAME_DIGITS)
      expect(dotOf(frame.vAxis, frame.vAxis)).toBeCloseTo(1, FRAME_DIGITS)
      expect(dotOf(frame.uAxis, frame.vAxis)).toBeCloseTo(0, FRAME_DIGITS)
      expect(frame.uAxis.x * frame.vAxis.y - frame.uAxis.y * frame.vAxis.x).toBeCloseTo(
        1,
        FRAME_DIGITS,
      )
    }
  })
})

describe('the frame of the deck of a turned mansard', () => {
  it('turns with the roof: u along its first edge and v along the inward normal of that edge', () => {
    const { frame } = deckOf(turnedDeckRoof())

    expectPoint(frame.origin, at(0, 0, DECK_HEIGHT_MM))
    expectPoint(frame.uAxis, at(ALONG, ACROSS, 0))
    expectPoint(frame.vAxis, at(-ACROSS, ALONG, 0))
  })

  it('gives the corners of the deck the u and v of the corners of the unturned deck', () => {
    const { frame, pieces } = deckOf(turnedDeckRoof())
    const corners = pieces
      .flat()
      .map((corner): [number, number] => [uOf(corner, frame), vOf(corner, frame)])

    expect(corners).toHaveLength(UNTURNED_DECK_CORNERS.length)
    for (const [u, v] of UNTURNED_DECK_CORNERS) {
      const found = corners.some(
        ([cornerU, cornerV]) =>
          Math.abs(cornerU - u) < CORNER_TOLERANCE_MM &&
          Math.abs(cornerV - v) < CORNER_TOLERANCE_MM,
      )
      expect(found, `a deck corner at u ${u} and v ${v}`).toBe(true)
    }
  })
})

describe('the frame of the deck of a gambrel whose outline starts at a gable end', () => {
  it('runs along the first eave edge in outline order, which is the north one', () => {
    const { frame, pieces } = deckOf(gambrelDeckStartedAtAGable())

    expectPoint(frame.origin, at(0, 0, DECK_HEIGHT_MM))
    expectPoint(frame.uAxis, at(-1, 0, 0))
    expectPoint(frame.vAxis, at(0, -1, 0))
    for (const corner of pieces.flat()) {
      expect(uOf(corner, frame)).toBeCloseTo(-corner.x, FRAME_DIGITS)
      expect(vOf(corner, frame)).toBeCloseTo(-corner.y, FRAME_DIGITS)
    }
  })
})

describe('the frames of the lower planes of a roof with a deck', () => {
  it.each(SIDES)('are those of the plain mansard on the %s side', (side) => {
    const frameOf = (roof: Roof): SurfaceFrame | undefined =>
      roofSceneNode(roof, floor).planes.find(
        (plane) => plane.edgeId === side && plane.tier === undefined,
      )?.frame

    expect(frameOf(mansardDeckRoof())).toBeDefined()
    expect(frameOf(mansardDeckRoof())).toStrictEqual(frameOf(mansardRoof()))
  })
})
