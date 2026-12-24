import type { BoxGutter, Roof, RoofEdgeKind, RoofProfile } from './roof'
import type { Extensions, Point } from './types'

/** `attached` runs along the house. `open` faces the yard. */
export type PorchEdgeKind = 'attached' | 'open'

/** How an open edge meets the house: on a column set in from the wall, or on a ledger at it. */
export type PorchWallTie = 'column' | 'ledger'

export interface PorchEdge {
  id: string
  /** Start corner in plan millimeters. The edge runs to the next edge's start. */
  start: Point
  kind: PorchEdgeKind
  /** Overrides the roof edge kind. Absent: `attached` gives `abutting`, `open` gives `eave`. */
  roofEdge?: RoofEdgeKind
  /**
   * The gutter set into the top of the porch roof along the eave of this edge. Absent means no
   * gutter. Read only when the edge is `open` and its roof edge kind is `eave`, and only on the
   * first edge of the edges that share one roof slope.
   */
  gutter?: BoxGutter
}

export interface PorchSupports {
  shape: 'round' | 'square'
  /** Column diameter or side, in millimeters. */
  columnWidth: number
  /** Largest center-to-center spacing along an open edge. */
  maximumSpacing: number
  /** Height of the pier top above the deck. 0 means the column stands on the deck. */
  pierHeight: number
  pierWidth: number
}

/** `sloped` goes down with the treads. `level` keeps its height out to the foot. */
export type PorchCheekWallTop = 'sloped' | 'level'

export interface PorchCheekWalls {
  top: PorchCheekWallTop
  /** Millimeters from the front edges of the treads to the top of a sloped wall, or from the top tread to the top of a level one. No wall stands above the deck. */
  height: number
  /** Millimeters across a wall, inside the width of the flight. A wall takes up at most a quarter of that width. */
  thickness: number
}

export interface PorchSteps {
  id: string
  edgeId: string
  /** Millimeters from the edge start to the center of the flight. */
  position: number
  width: number
  treadDepth: number
  /** PorchMaterial id of the flight. Absent: wood. */
  material?: string
  /** The low walls at both sides of the flight. Absent means none. */
  cheekWalls?: PorchCheekWalls
}

export interface PorchRailing {
  /** Millimeters from the deck to the top of the rail. */
  height: number
}

export interface PorchRoof {
  pitch: number
  overhang: number
  /** Where the slope changes with height, as on a roof (ADR-0284). Absent means one plane of `pitch` on each eave. */
  profile?: RoofProfile
}

export interface Porch {
  id: string
  name?: string
  /** Closed loop, counterclockwise: convex, or right-angled with inside corners. */
  outline: PorchEdge[]
  /** How far the deck surface sits below the host floor's finished floor. */
  deckDrop: number
  /** PorchMaterial id of the deck. Absent: wood. */
  deckMaterial?: string
  /** Beam top and roof plate above the host floor's finished floor. Absent: its wall height. */
  plateHeight?: number
  /** Ties an open edge to the house by a column at the wall or a ledger board on it. Absent means `column`. */
  wallTie?: PorchWallTie
  supports?: PorchSupports
  /** Absent means no railing. */
  railing?: PorchRailing
  steps: PorchSteps[]
  /** Absent means an open deck with no roof. */
  roof?: PorchRoof
  extensions?: Extensions
}

const FIELD_OF_PORCH_ALONE = 'deckDrop' satisfies Exclude<keyof Porch, keyof Roof>

export function isPorch(source: Roof | Porch): source is Porch {
  return FIELD_OF_PORCH_ALONE in source
}

/** The parameters of a porch that a parameters edit replaces. The rest of the porch stays. */
export type PorchParameters = Pick<
  Porch,
  'deckDrop' | 'plateHeight' | 'wallTie' | 'supports' | 'railing' | 'roof' | 'deckMaterial'
>
