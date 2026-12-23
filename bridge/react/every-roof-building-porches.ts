import {
  createPorch,
  porchPresetFor,
  porchRoofFormChange,
  type NewPorchEdge,
  type PeriodId,
  type Point,
  type Porch,
} from '../../core'

// The porches of the `every-roof-building` scene, with the deck, the supports, the railing, and the
// roof of the period, as the Porch tool and the porch inspector give them.

const FLIGHT_WIDTH_MM = 1200
const TREAD_DEPTH_MM = 280

interface PorchShape {
  readonly edges: readonly NewPorchEdge[]
  readonly flight: { readonly edgeId: string; readonly position: number }
}

/** An open side with the eave that the Porch tool stores. A side that Add arm makes stores none. */
function eaveSide(id: string, start: Point): NewPorchEdge {
  return { id, start, kind: 'open', roofEdge: 'eave' }
}

function wallSide(id: string, start: Point): NewPorchEdge {
  return { id, start, kind: 'attached', roofEdge: 'abutting' }
}

function periodPorch(period: PeriodId, id: string, { edges, flight }: PorchShape): Porch {
  const { deckDrop, supports, railing, roof } = porchPresetFor(period)
  return createPorch({
    id,
    edges: [...edges],
    deckDrop,
    ...(supports && { supports }),
    ...(railing && { railing }),
    ...(roof && { roof: { pitch: roof.pitch, overhang: roof.overhang } }),
    steps: [{ ...flight, id: `${id}-steps`, width: FLIGHT_WIDTH_MM, treadDepth: TREAD_DEPTH_MM }],
  })
}

interface FrontPorch {
  readonly left: number
  readonly width: number
  readonly depth: number
}

/** A porch against a front wall on y = 0 with one flight at the middle of its front. */
function frontPorch({ left, width, depth }: FrontPorch): PorchShape {
  const right = left + width
  return {
    edges: [
      eaveSide('front', { x: left, y: -depth }),
      eaveSide('east', { x: right, y: -depth }),
      wallSide('wall', { x: right, y: 0 }),
      eaveSide('west', { x: left, y: 0 }),
    ],
    flight: { edgeId: 'front', position: width / 2 },
  }
}

/** The porch on the front of the wing, whose hip roof runs on into the wing roof along two valleys. */
function wingPorch(period: PeriodId): Porch {
  return periodPorch(period, 'wing-porch', frontPorch({ left: 10_500, width: 3000, depth: 2000 }))
}

/** The porch on the front of the main block, under a mansard roof with a level deck. */
function mansardPorch(period: PeriodId): Porch {
  const porch = periodPorch(
    period,
    'mansard-porch',
    frontPorch({ left: 3600, width: 3000, depth: 1800 }),
  )
  return { ...porch, ...porchRoofFormChange(porch, 'mansard', period) }
}

/**
 * The porch that wraps the north-west corner of the main block, with an arm on its north side. Its
 * roof turns the corner and takes a valley on each side of the arm.
 */
function wrapAroundPorch(period: PeriodId): Porch {
  return periodPorch(period, 'wrap-around-porch', {
    edges: [
      eaveSide('east-end', { x: 5000, y: 7000 }),
      eaveSide('north-east', { x: 5000, y: 9000 }),
      { id: 'arm-east', start: { x: 4500, y: 9000 } },
      { id: 'arm-north', start: { x: 4500, y: 10_500 } },
      { id: 'arm-west', start: { x: 2500, y: 10_500 } },
      eaveSide('north-west', { x: 2500, y: 9000 }),
      eaveSide('west', { x: -2000, y: 9000 }),
      eaveSide('south-end', { x: -2000, y: 3400 }),
      wallSide('west-wall', { x: 0, y: 3400 }),
      wallSide('north-wall', { x: 0, y: 7000 }),
    ],
    flight: { edgeId: 'north-west', position: 1000 },
  })
}

export function groundPorches(period: PeriodId): Porch[] {
  return [wingPorch(period), mansardPorch(period), wrapAroundPorch(period)]
}
