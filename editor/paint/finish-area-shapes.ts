import {
  isSameFace,
  type FaceRun,
  type FaceSpan,
  type FinishRegion,
  type FinishRegionPart,
  type OutlineCorner,
  type ScopeFace,
  type WallFaceId,
} from '../../core'
import type { CeilingPlan } from './ceiling-plan'
import { ROOM_CEILING_SHAPES } from './ceiling-shapes'

export type StartingShapeId =
  | 'wainscot'
  | 'frieze'
  | 'stripe'
  | 'accent-panel'
  | 'diagonal'
  | 'wrap-corners'
  | 'wrap-ceiling'
  | 'custom-shape'
  | 'base'
  | 'upper-band'
  | 'band-below-top'
  | 'turn-corner'
  | 'border'
  | 'divide-ceiling'
  | 'panel'

export interface ShapeContext {
  /** The wall that a shape of one wall starts on. Absent, that is the first of `faces`. */
  face?: WallFaceId
  faces: readonly ScopeFace[]
  /** The walls that the first part of an area runs along, for a part that is added to the area. */
  run?: FaceRun
  /** The ceiling of the room. Absent outdoors. */
  ceiling?: CeilingPlan | undefined
}

/**
 * What a new area or a new part of one starts as. The user can change every part of it
 * afterwards.
 */
export interface StartingShape {
  id: StartingShapeId
  label: string
  description: string
  /** The parts that a new area or a new part of one starts with. */
  parts: (context: ShapeContext) => FinishRegionPart[]
  /** The parts that it adds to an area, where they differ from those of a new one. */
  addedParts?: (context: ShapeContext) => FinishRegionPart[]
  /** Why the shape cannot be made here, which makes its menu entry unavailable. */
  unavailableReason?: string | undefined
}

const WAINSCOT_HEIGHT_MM = 900
const FRIEZE_DEPTH_MM = 450
const STRIPE_BOTTOM_MM = 900
const STRIPE_TOP_MM = 1050
const ACCENT_PANEL_WIDTH_MM = 1200
const WRAP_WIDTH_MM = 600
const WRAP_CEILING_DEPTH_MM = 600
const BASE_HEIGHT_MM = 900
const BAND_BELOW_TOP_DEPTH_MM = 300
const CUSTOM_SHAPE_MARGIN_MM = 600

const NO_PLACE_REASON = 'The walls here leave no place for this shape.'

export type Band = Extract<FinishRegionPart, { kind: 'band' }>
export type Outline = Extract<FinishRegionPart, { kind: 'outline' }>

function bandAround(bottom: Band['bottom'], top: Band['top']): FinishRegionPart[] {
  return [{ kind: 'band', run: { kind: 'all' }, bottom, top }]
}

/** A full-height band on parts of the walls. */
function bandOnSpans(spans: readonly FaceSpan[]): FinishRegionPart[] {
  return [
    {
      kind: 'band',
      run: { kind: 'faces', spans },
      bottom: { from: 'bottom', mm: 0 },
      top: { from: 'top', mm: 0 },
    },
  ]
}

/** The wall of a shape of one wall, or none for a scope with no walls. */
function startingWalls({ face, faces }: ShapeContext): readonly ScopeFace[] {
  const chosen = faces.filter((wall) => face !== undefined && isSameFace(wall.face, face))
  return [...chosen, ...faces].slice(0, 1)
}

/** The neighbors of a wall, in the order in which a person passes them who goes around the scope. */
export function neighborsAround({ face, atStart, atEnd }: ScopeFace) {
  return face.side === 'left' ? [atStart, atEnd] : [atEnd, atStart]
}

/**
 * A whole wall and a part of each neighbor, measured from the end at which the neighbor meets it. The
 * widths are in the order of `neighborsAround`. A neighbor that is met between its own ends has no
 * end to measure from, so it has no part.
 */
export function wrapSpans(
  wall: ScopeFace,
  widthsMm: readonly (number | undefined)[] = [],
): FaceSpan[] {
  const strips = neighborsAround(wall).flatMap((neighbor, index): FaceSpan[] => {
    if (neighbor?.end === undefined) return []
    const width = { from: neighbor.end, mm: widthsMm[index] ?? WRAP_WIDTH_MM }
    return [{ ...neighbor.face, [neighbor.end === 'start' ? 'to' : 'from']: width }]
  })
  return [wall.face, ...strips]
}

const wrapParts = (context: ShapeContext): FinishRegionPart[] =>
  bandOnSpans(startingWalls(context).flatMap((wall) => wrapSpans(wall)))

function ceilingStrip(run: FaceRun): FinishRegionPart {
  return { kind: 'ceiling-band', run, depthMm: WRAP_CEILING_DEPTH_MM }
}

const wholeStartingWalls = (context: ShapeContext): FaceSpan[] =>
  startingWalls(context).map(({ face }) => face)

const WRAP_CEILING: StartingShape = {
  id: 'wrap-ceiling',
  label: 'Wrap onto the ceiling',
  description: 'One whole wall, and a strip of the ceiling along it.',
  parts: (context) => {
    const spans = wholeStartingWalls(context)
    return [...bandOnSpans(spans), ceilingStrip({ kind: 'faces', spans })]
  },
  addedParts: (context) => [
    ceilingStrip(context.run ?? { kind: 'faces', spans: wholeStartingWalls(context) }),
  ],
}

/** An outline on the wall of a shape of one wall. */
const outlineOnWall =
  (corners: readonly OutlineCorner[]) =>
  (context: ShapeContext): FinishRegionPart[] =>
    startingWalls(context).map(({ face }) => ({ kind: 'outline', ...face, corners }))

function outlineCorner(
  from: 'start' | 'end',
  upFrom: 'bottom' | 'top',
  marginMm: number,
): OutlineCorner {
  return { along: { from, mm: marginMm }, up: { from: upFrom, mm: marginMm } }
}

const DIAGONAL: StartingShape = {
  id: 'diagonal',
  label: 'Diagonal',
  description: 'A triangle on one wall, from a lower corner to the opposite upper corner.',
  parts: outlineOnWall([
    outlineCorner('start', 'bottom', 0),
    outlineCorner('end', 'bottom', 0),
    outlineCorner('start', 'top', 0),
  ]),
}

const CUSTOM_SHAPE: StartingShape = {
  id: 'custom-shape',
  label: 'Custom shape',
  description: 'A rectangle on one wall, with corners to move, add, and remove.',
  parts: outlineOnWall([
    outlineCorner('start', 'bottom', CUSTOM_SHAPE_MARGIN_MM),
    outlineCorner('end', 'bottom', CUSTOM_SHAPE_MARGIN_MM),
    outlineCorner('end', 'top', CUSTOM_SHAPE_MARGIN_MM),
    outlineCorner('start', 'top', CUSTOM_SHAPE_MARGIN_MM),
  ]),
}

const ROOM_WALL_SHAPES: readonly StartingShape[] = [
  {
    id: 'wainscot',
    label: 'Wainscot',
    description: 'A band on all walls, from the floor to the height of a chair back.',
    parts: () => bandAround({ from: 'bottom', mm: 0 }, { from: 'bottom', mm: WAINSCOT_HEIGHT_MM }),
  },
  {
    id: 'frieze',
    label: 'Frieze',
    description: 'A band on all walls, directly under the ceiling.',
    parts: () => bandAround({ from: 'top', mm: FRIEZE_DEPTH_MM }, { from: 'top', mm: 0 }),
  },
  {
    id: 'stripe',
    label: 'Stripe',
    description: 'A narrow band on all walls, at the height of a chair rail.',
    parts: () =>
      bandAround({ from: 'bottom', mm: STRIPE_BOTTOM_MM }, { from: 'bottom', mm: STRIPE_TOP_MM }),
  },
  {
    id: 'accent-panel',
    label: 'Accent panel',
    description: 'A strip in the middle of one wall, from the floor to the ceiling.',
    parts: (context) =>
      bandOnSpans(
        startingWalls(context).map(({ face }) => ({
          ...face,
          from: { from: 'center', mm: -ACCENT_PANEL_WIDTH_MM / 2 },
          to: { from: 'center', mm: ACCENT_PANEL_WIDTH_MM / 2 },
        })),
      ),
  },
  DIAGONAL,
  {
    id: 'wrap-corners',
    label: 'Wrap around the corners',
    description: 'One whole wall, and a part of the wall on each side of it.',
    parts: wrapParts,
  },
  WRAP_CEILING,
  CUSTOM_SHAPE,
]

const STORY_EXTERIOR_SHAPES: readonly StartingShape[] = [
  {
    id: 'base',
    label: 'Base',
    description: 'A band on all outside walls, up from the floor level.',
    parts: () => bandAround({ from: 'bottom', mm: 0 }, { from: 'bottom', mm: BASE_HEIGHT_MM }),
  },
  {
    id: 'upper-band',
    label: 'Upper band',
    description: 'A band on all outside walls, from the height of a base to the top.',
    parts: () => bandAround({ from: 'bottom', mm: BASE_HEIGHT_MM }, { from: 'top', mm: 0 }),
  },
  {
    id: 'band-below-top',
    label: 'Band below the top',
    description: 'A band on all outside walls, directly under the top of the walls.',
    parts: () => bandAround({ from: 'top', mm: BAND_BELOW_TOP_DEPTH_MM }, { from: 'top', mm: 0 }),
  },
  {
    id: 'turn-corner',
    label: 'Turn the corner',
    description: 'One whole outside wall, and a part of the wall on each side of it.',
    parts: wrapParts,
  },
  DIAGONAL,
  CUSTOM_SHAPE,
]

/* eslint-disable @typescript-eslint/naming-convention -- the keys are kinds of surface, which are data. */
const SHAPES = {
  'room-walls': ROOM_WALL_SHAPES,
  'room-ceiling': ROOM_CEILING_SHAPES,
  'story-exterior': STORY_EXTERIOR_SHAPES,
}
/* eslint-enable @typescript-eslint/naming-convention */

/** The shapes that a new area or a new part of one can start as on a surface. */
export function startingShapes(on: keyof typeof SHAPES): StartingShape[] {
  return [...SHAPES[on]]
}

/** The same shapes, each that makes no part in the context with the reason. */
export function shapesIn(shapes: readonly StartingShape[], context: ShapeContext): StartingShape[] {
  return shapes.map((shape) =>
    shape.parts(context).length > 0 ? shape : { ...shape, unavailableReason: NO_PLACE_REASON },
  )
}

/** What the interface calls an area, also one whose name the user has emptied. */
export function areaNameOf({ name }: Pick<FinishRegion, 'name'>): string {
  return name ?? 'Unnamed area'
}
