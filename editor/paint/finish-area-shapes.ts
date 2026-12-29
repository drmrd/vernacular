import type { FinishRegion, FinishRegionPart, ScopeFace, WallFaceId } from '../../core'

export type StartingShapeId =
  | 'wainscot'
  | 'frieze'
  | 'stripe'
  | 'accent-panel'
  | 'wrap-corners'
  | 'base'
  | 'upper-band'
  | 'band-below-top'
  | 'turn-corner'

export interface ShapeContext {
  /** The wall that a shape of one wall starts on. */
  face?: WallFaceId
  faces: readonly ScopeFace[]
}

/** What a new area starts as. The user can change every part of it afterwards. */
export interface StartingShape {
  id: StartingShapeId
  label: string
  description: string
  /** The parts of a new area. */
  parts: (context: ShapeContext) => FinishRegionPart[]
}

const WAINSCOT_HEIGHT_MM = 900
const FRIEZE_DEPTH_MM = 450
const STRIPE_BOTTOM_MM = 900
const STRIPE_TOP_MM = 1050

export type Band = Extract<FinishRegionPart, { kind: 'band' }>

function bandAround(bottom: Band['bottom'], top: Band['top']): FinishRegionPart[] {
  return [{ kind: 'band', run: { kind: 'all' }, bottom, top }]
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
]

/** The shapes that "Add an area" offers on a surface. */
export function startingShapes(on: 'room-walls' | 'story-exterior'): StartingShape[] {
  return on === 'room-walls' ? [...ROOM_WALL_SHAPES] : []
}

/** What the interface calls an area, also one whose name the user has emptied. */
export function areaNameOf({ name }: Pick<FinishRegion, 'name'>): string {
  return name ?? 'Unnamed area'
}
