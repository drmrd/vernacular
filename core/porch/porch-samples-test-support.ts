import { createPorch } from './create-porch'
import { startingFlightPlace, withNewPorchSteps } from './new-porch-steps'
import type { Porch, PorchSteps } from '../model/porch'

export const SAMPLE_PORCH_LENGTH_MM = 6000
const SAMPLE_PORCH_DEPTH_MM = 2400
const SAMPLE_DECK_DROP_MM = 450
const SAMPLE_COLUMN_WIDTH_MM = 150
const SAMPLE_MAXIMUM_SPACING_MM = 2400
const SAMPLE_PIER_WIDTH_MM = 300
const SAMPLE_RAILING_HEIGHT_MM = 900
const SAMPLE_STEPS_POSITION_MM = 3000
export const SAMPLE_STEPS_WIDTH_MM = 1200
export const SAMPLE_TREAD_DEPTH_MM = 280
const SAMPLE_PITCH = 0.25
const SAMPLE_OVERHANG_MM = 300
export const SAMPLE_PLATE_HEIGHT_MM = 2700
const SAMPLE_CEILING_HEIGHT_MM = 2438
const SAMPLE_GRADE_ELEVATION_MM = -1200

/** The floor and the grade a porch is derived against, as `PorchContext` will name them. */
export const SAMPLE_PORCH_CONTEXT = {
  floor: { elevation: 0, defaultCeilingHeight: SAMPLE_CEILING_HEIGHT_MM },
  gradeElevation: SAMPLE_GRADE_ELEVATION_MM,
}

/**
 * A 6 m by 2.4 m porch with the house to the north: three open sides, one attached side, a flight
 * of steps on the south side, and a roof. The outline runs counterclockwise.
 */
export function samplePorch(overrides: Partial<Porch> = {}): Porch {
  const porch = createPorch({
    id: 'porch-sample',
    edges: [
      { id: 'south', start: { x: 0, y: 0 } },
      { id: 'east', start: { x: SAMPLE_PORCH_LENGTH_MM, y: 0 } },
      {
        id: 'north',
        start: { x: SAMPLE_PORCH_LENGTH_MM, y: SAMPLE_PORCH_DEPTH_MM },
        kind: 'attached',
      },
      { id: 'west', start: { x: 0, y: SAMPLE_PORCH_DEPTH_MM } },
    ],
    deckDrop: SAMPLE_DECK_DROP_MM,
    plateHeight: SAMPLE_PLATE_HEIGHT_MM,
    supports: {
      shape: 'square',
      columnWidth: SAMPLE_COLUMN_WIDTH_MM,
      maximumSpacing: SAMPLE_MAXIMUM_SPACING_MM,
      pierHeight: 0,
      pierWidth: SAMPLE_PIER_WIDTH_MM,
    },
    railing: { height: SAMPLE_RAILING_HEIGHT_MM },
    steps: [
      {
        id: 'front-steps',
        edgeId: 'south',
        position: SAMPLE_STEPS_POSITION_MM,
        width: SAMPLE_STEPS_WIDTH_MM,
        treadDepth: SAMPLE_TREAD_DEPTH_MM,
      },
    ],
    roof: { pitch: SAMPLE_PITCH, overhang: SAMPLE_OVERHANG_MM },
  })
  return { ...porch, ...overrides }
}

/** The sample porch with no supports stored, so the porch stands on nothing. */
export function porchWithoutSupports(): Porch {
  const porch = samplePorch()
  delete porch.supports
  return porch
}

/** The sample porch with no railing stored, so its open sides have none. */
export function porchWithoutRailing(): Porch {
  const porch = samplePorch()
  delete porch.railing
  return porch
}

/** The sample porch with no roof stored, so the deck stays open to the sky. */
export function porchWithoutRoof(): Porch {
  const porch = samplePorch()
  delete porch.roof
  return porch
}

/** The sample porch as a bare stoop: a deck and its steps, with no supports, railing, or roof. */
export function stoop(): Porch {
  const porch = porchWithoutRoof()
  delete porch.supports
  delete porch.railing
  return porch
}

const TWO = 2
const SIDE_STEPS_POSITION_MM = 1200
const NEAR_STEPS_POSITION_MM = 1500
const FAR_STEPS_POSITION_MM = 4500

/**
 * The steps of the porch with one more flight at the starting place, where "Add steps" starts, or
 * undefined when no open side has room.
 */
export function withStartingFlight(porch: Porch): PorchSteps[] | undefined {
  const at = startingFlightPlace(porch)
  return at === undefined ? undefined : withNewPorchSteps(porch, at)
}

/** A flight of steps like the sample's, on the edge and at the position given. */
export function sampleFlight(id: string, edgeId: string, position: number): PorchSteps {
  return {
    id,
    edgeId,
    position,
    width: SAMPLE_STEPS_WIDTH_MM,
    treadDepth: SAMPLE_TREAD_DEPTH_MM,
  }
}

/** The sample porch with a second flight of steps, on its east side. */
export function porchWithFlightsOnTwoSides(): Porch {
  return samplePorch({
    steps: [
      sampleFlight('front-steps', 'south', SAMPLE_STEPS_POSITION_MM),
      sampleFlight('side-steps', 'east', SIDE_STEPS_POSITION_MM),
    ],
  })
}

/** The sample porch with two flights on its south side, the second listed one first along it. */
export function porchWithTwoFlightsOnOneSide(): Porch {
  return samplePorch({
    steps: [
      sampleFlight('far-steps', 'south', FAR_STEPS_POSITION_MM),
      sampleFlight('near-steps', 'south', NEAR_STEPS_POSITION_MM),
    ],
  })
}

/** The sample porch with a flight on each of its three open sides. */
export function porchWithFlightOnEveryOpenSide(): Porch {
  return samplePorch({
    steps: [
      sampleFlight('front-steps', 'south', SAMPLE_STEPS_POSITION_MM),
      sampleFlight('side-steps', 'east', SIDE_STEPS_POSITION_MM),
      sampleFlight('back-steps', 'west', SIDE_STEPS_POSITION_MM),
    ],
  })
}

/** The sample porch with its whole south side taken by flights and no room left beside the others. */
export function porchWithNoRoomForAFlight(): Porch {
  const southSlots = SAMPLE_PORCH_LENGTH_MM / SAMPLE_STEPS_WIDTH_MM
  const south = Array.from({ length: southSlots }, (_, slot) =>
    sampleFlight(
      `south-steps-${slot}`,
      'south',
      SAMPLE_STEPS_WIDTH_MM * slot + SAMPLE_STEPS_WIDTH_MM / TWO,
    ),
  )
  return samplePorch({
    steps: [
      ...south,
      sampleFlight('side-steps', 'east', SIDE_STEPS_POSITION_MM),
      sampleFlight('back-steps', 'west', SIDE_STEPS_POSITION_MM),
    ],
  })
}

/**
 * The sample porch on a masonry deck with two flights on its south side: a masonry one, then one
 * with no material stored.
 */
export function porchWithAMasonryAndAPlainFlight(): Porch {
  return samplePorch({
    deckMaterial: 'masonry',
    steps: [
      { ...sampleFlight('masonry-steps', 'south', NEAR_STEPS_POSITION_MM), material: 'masonry' },
      sampleFlight('plain-steps', 'south', FAR_STEPS_POSITION_MM),
    ],
  })
}

/** The same porch with a gable on one open edge, so that side has no roof plane. */
export function porchWithGable(porch: Porch, edgeId: string): Porch {
  const outline = porch.outline.map((edge) =>
    edge.id === edgeId ? { ...edge, roofEdge: 'gable' as const } : edge,
  )
  return { ...porch, outline }
}

/** The same porch stored clockwise: edges in reverse order, each starting where it used to end. */
export function clockwiseForm(porch: Porch): Porch {
  const outline = porch.outline
    .map((edge, index, edges) => ({
      ...edge,
      start: edges[(index + 1) % edges.length]?.start ?? edge.start,
    }))
    .reverse()
  return { ...porch, outline }
}

/** The sample porch stored as it is, and stored clockwise, as the forms a loop can take. */
export const BOTH_WINDINGS: readonly [string, (porch: Porch) => Porch][] = [
  ['counterclockwise', (porch) => porch],
  ['clockwise', clockwiseForm],
]

/** The same porch with its outline stored starting at the edge `shift` places later, same winding. */
export function storedFrom(porch: Porch, shift: number): Porch {
  return {
    ...porch,
    outline: [...porch.outline.slice(shift), ...porch.outline.slice(0, shift)],
  }
}

const SAMPLE_EDGE_COUNT = 4

/** Both windings, each stored from each of the four edges of a four-edge porch. */
export const EVERY_STORED_FORM: readonly [string, (porch: Porch) => Porch][] =
  BOTH_WINDINGS.flatMap(([winding, form]) =>
    Array.from({ length: SAMPLE_EDGE_COUNT }, (_, shift) => shift).map(
      (shift): [string, (porch: Porch) => Porch] => [
        `${winding} from edge ${shift}`,
        (porch) => storedFrom(form(porch), shift),
      ],
    ),
  )
