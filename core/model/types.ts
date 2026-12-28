import type { NamedColor } from '../color/color'
import type { AssetReference } from './asset-reference'
import type { Bay } from './bay'
import type { EnvironmentScene, OpeningLight } from './environment-scene'
import type { FinishRegion } from './finish-regions'
import type { SillOrLintelSetting } from './opening-sill-and-lintel'
import type { SurfaceTreatment } from './paint'
import type { Porch } from './porch'
import type { Roof } from './roof'
import type { Site } from './site'

/** `'positive'` is the left of a wall from its start to its end, as `leftNormal` has it. */
export type WallSide = 'positive' | 'negative'

/**
 * Third-party extension data. Keys are reverse-DNS namespaces (for example
 * "com.example.solar"); values are arbitrary JSON owned by that namespace. The
 * CORE schema validates this as an open object so namespaced data never breaks
 * CORE validation. See docs/specs/2026-06-10-vernacular-floor-plan-format.md,
 * section 6.3.
 */
export type Extensions = Record<string, unknown>

export type UnitSystem = 'imperial' | 'metric'

/** References an entry in the PeriodRegistry. Validated at the registry boundary, not by this alias. */
export type PeriodId = string

/** References an entry in the StyleRegistry. Validated at the registry boundary, not by this alias. */
export type StyleId = string

/**
 * References an entry in the RoomPurposeRegistry. Validated at the registry
 * boundary, not by this alias.
 */
export type RoomPurposeId = string

/**
 * A style tag: a StyleRegistry id, optionally marked as the vernacular variant
 * of an academic style. The `vernacular` modifier is meaningful only when the
 * referenced Style entry declares `hasVernacularVariant`; it is ignored on
 * entries that are themselves vernacular forms.
 */
export interface StyleTag {
  styleId: StyleId
  vernacular?: boolean
}

/** Monotonically increasing project-schema version; drives the migration chain. */
export type SchemaVersion = number

export interface ProjectMeta {
  name: string
  units: UnitSystem
  /** The project's default chronological period; floors and rooms can override. */
  period: PeriodId
  /** The project's default architectural style; floors and rooms can override. */
  style?: StyleTag
  schemaVersion: SchemaVersion
  /**
   * Additive revision within `schemaVersion`; a revision adds optional fields
   * without changing how older documents read. Absent means revision 0. See ADR-0178.
   * @asType integer
   * @minimum 0
   */
  schemaRevision?: number
  appVersion: string
  /**
   * Per-registry version the project was last saved against, keyed by registry
   * name (for example "elementTypes" or "finishes"). Drives registry-aware
   * migration. See the design specification, section 3.4.
   */
  registryVersions: Record<string, number>
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

/** A point in floor-plan space, in millimeters. x increases rightward, y increases upward. */
export interface Point {
  x: number
  y: number
}

export interface Wall {
  id: string
  start: Point
  end: Point
  /** Wall thickness in millimeters. */
  thickness: number
  /**
   * References an entry in the ConstructionProfileRegistry. Validated at the
   * registry boundary, not by this alias. Absent preserves the single-`thickness`
   * footprint; present resolves to the assembly's total thickness.
   */
  constructionProfile?: string
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

/** One end of a wall: its start point or its end point. */
export type WallEnd = 'start' | 'end'

export interface OpeningOrientation {
  /** Which jamb anchors the leaf, as the host-wall end nearer it. */
  hinge: WallEnd
  /** Sign of the wall's left-hand normal the leaf opens toward. */
  facing: 'positive' | 'negative'
}

export interface Opening {
  id: string
  /** ElementType id, category 'opening'. */
  type: string
  hostWallId: string
  /** Millimeters from the host wall start to the opening center, along the wall. */
  position: number
  /** Opening width in millimeters. */
  width: number
  /** Opening height in millimeters. */
  height: number
  /** Height of the sill above the finished floor, in millimeters. */
  sillHeight: number
  orientation: OpeningOrientation
  /** True on the one door that is the project's main entrance. Absent on every other opening. */
  entrance?: true
  /**
   * Millimeters the window stands out from the outer face of its host wall. Absent means the
   * default of the type; a type that does not project ignores it.
   */
  projection?: number
  /** The sill below the opening. Absent: it follows the cladding of the wall (ADR-0310). */
  sill?: SillOrLintelSetting
  /** The lintel above the opening. Absent: it follows the cladding of the wall (ADR-0310). */
  lintel?: SillOrLintelSetting
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

export interface UnderlayPlacement {
  /** World position (millimeters) of the underlay's pixel origin (top-left). */
  offset: Point
  /** World millimeters per source image pixel; the calibrated scale. */
  millimetersPerPixel: number
  /**
   * Rotation in radians about `offset`. Positive values rotate clockwise on
   * screen, matching the image's downward-y pixel axes; 0 for an axis-aligned
   * underlay.
   */
  rotation: number
}

/** Enumerates the discriminant `kind` values of `UnderlaySource`: the raster, document, and scene source families. */
export type UnderlayKind = 'raster' | 'document' | 'scene'

/** Reference + per-kind data for an underlay's source content (content-addressed, ADR-0007). */
export type UnderlaySource =
  | { kind: 'raster'; image: AssetReference }
  | { kind: 'document'; document: AssetReference; page: number }
  | { kind: 'scene'; scene: AssetReference }

export interface Underlay {
  id: string
  /** Discriminated reference to the underlay's source content (content-addressed, ADR-0007). */
  source: UnderlaySource
  /** Source content dimensions in pixels. */
  width: number
  height: number
  placement: UnderlayPlacement
  /** 0 (transparent) to 1 (opaque). */
  opacity: number
  visible: boolean
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

export interface Dimension {
  id: string
  /** First measured point, in world millimeters. */
  start: Point
  /** Second measured point, in world millimeters. */
  end: Point
  /**
   * Perpendicular offset of the dimension line from the measured segment, in
   * millimeters. 0 places the dimension line on the segment.
   */
  offset: number
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

export interface Floor {
  id: string
  name: string
  /** Elevation of the finished floor surface, in millimeters. */
  elevation: number
  /** Default ceiling height for rooms on this floor, in millimeters. */
  defaultCeilingHeight: number
  /** Explicit period override; absent means inherit the project period. */
  periodOverride?: PeriodId
  /** Explicit style override; absent means inherit the project style. */
  styleOverride?: StyleTag
  walls: Wall[]
  underlays: Underlay[]
  openings: Opening[]
  dimensions: Dimension[]
  /** Placed furniture and other movable objects on this floor. */
  furniture: FurnitureInstance[]
  /** Roofs hosted by this floor; their heights are measured from its finished floor. Absent when the floor has no roof. */
  roofs?: Roof[]
  /** Porches hosted by this floor; their heights are measured from its finished floor. Absent when the floor has no porch. */
  porches?: Porch[]
  /** Bay windows on the walls of this floor. Absent when the floor has no bay. */
  bays?: Bay[]
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

/**
 * User-supplied metadata for a derived room, stored separately from geometry.
 * Held in a room record of `Project.roomRecords`, which binds the room to its wall faces
 * and a point. A room without a record has no overrides.
 *
 * The old-house architectural vocabulary fields (`purpose`, `subPurpose`,
 * `periodOverride`, `styleOverride`) live here, each optional, alongside the
 * room name and custom polygon.
 */
export interface RoomOverride {
  /** User-entered display name for the room; absent means geometry only (no name). */
  name?: string
  /** Replacement boundary for cases where wall topology cannot infer a room (porch, L-shaped sub-zone). */
  customPolygon?: Point[]
  /** Primary room purpose, a RoomPurposeRegistry id. Absent means untagged. */
  purpose?: RoomPurposeId
  /** Optional finer-grained free-text purpose label (for example "Silver Pantry"). Never required. */
  subPurpose?: string
  /** Explicit period override; absent means inherit the floor or project period. */
  periodOverride?: PeriodId
  /** Explicit style override; absent means inherit the floor or project style. */
  styleOverride?: StyleTag
  /** Explicit ceiling-height override in millimeters; absent means inherit the floor default. */
  ceilingHeight?: number
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

/**
 * A project-local, user-editable palette (design spec 3.1: palettes[] is
 * project-local; the read-only bundled palettes live in the PaletteRegistry).
 */
export interface ProjectPalette {
  id: string
  name: string
  description?: string
  /** Optional chronological-period tags, referencing the PeriodRegistry (ADR-0046). */
  periods?: PeriodId[]
  colors: NamedColor[]
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

/** How a stair run is shaped in plan; see the design specification, sections 3.1 and 3.2. */
export type StairRunType = 'straight' | 'l-turn' | 'u-turn' | 'winder' | 'spiral'

/**
 * The pair of floors a stair joins. The run rises from `fromFloorId` to
 * `toFloorId`; the type does not enforce any elevation ordering, so keeping
 * the direction sensible is the caller's responsibility.
 */
export interface StairConnection {
  fromFloorId: string
  toFloorId: string
}

/** One wall face that bounded a room: a wall id and, once bound, the side of the wall. */
export interface RoomFaceRef {
  /** Id of the wall whose face bounded the room. */
  readonly wallId: string
  /**
   * Which face of the wall. A face without a side matches either face of the wall when faces
   * are scored; a record whose faces all lack a side and that has no anchor binds by its exact
   * wall set instead.
   */
  readonly side?: WallSide
}

/** A room's user data, stored apart from the room and bound to it by its wall faces and a point. */
export interface RoomRecord extends RoomOverride {
  /** Stable identity of the record; it survives edits to the room's walls. */
  readonly id: string
  /** Id of the floor the room is on; absent means the floor is not known. */
  readonly floorId?: string
  /** The wall faces that bounded the room when the record was last bound to it. */
  readonly boundary: readonly RoomFaceRef[]
  /** A plan point inside the room in world millimeters; absent means none is recorded yet. */
  readonly anchor?: Point
}

/**
 * A stair joining two floors. Stairs live in a top-level, floor-spanning array
 * rather than on a single floor because they connect two floors; see the design
 * specification, sections 3.1 and 3.2.
 */
export interface Stair {
  id: string
  runType: StairRunType
  /** Plan position of the stair origin, in world millimeters. */
  position: Point
  /** Run width in millimeters. */
  width: number
  /** Run length (plan footprint) in millimeters. */
  length: number
  /** Rotation in radians about `position`. */
  rotation: number
  connection: StairConnection
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

export interface FurnitureFootprint {
  /** Width of the furniture item in millimeters (the dimension along the x axis of the item's local frame). */
  width: number // mm
  /** Depth of the furniture item in millimeters (the dimension along the y axis of the item's local frame). */
  depth: number // mm
}

/** How a loaded model fills its box. Absent on an instance means 'contain'. */
export type FurnitureFit = 'contain' | 'stretch'

export interface FurnitureInstance {
  id: string
  assetRef: AssetReference
  /** Plan position in world millimeters. */
  position: Point // plan coordinates, mm
  /** Rotation in degrees; free angle, not snapped. */
  rotation: number // degrees, free angle (not snapped)
  /** Elevation above the finished floor in millimeters; 0 places the item on the floor. */
  elevationZ: number // mm above the floor; 0 sits on the floor
  footprint: FurnitureFootprint
  /** Vertical extent of the furniture massing in millimeters; the 3D box rises from elevationZ to elevationZ + height. */
  height: number // mm
  /** How a loaded model fills the box; absent means 'contain' (uniform scale). */
  fit?: FurnitureFit
  name?: string
  /** Reserved for future per-instance customization data; see the design spec. */
  customizations?: Record<string, unknown>
}

/**
 * A chimney stack: one masonry shaft that rises from its base floor through every floor above it
 * and ends above the roof. Stored on the project because it crosses floors, like stairs.
 */
export interface Chimney {
  id: string
  /** Plan center in world millimeters. */
  position: Point
  /** Millimeters along the local x axis. */
  width: number
  /** Millimeters along the local y axis. */
  depth: number
  /** Radians about `position`. */
  rotation: number
  baseFloorId: string
  /** Millimeters from the roof to the top of the cap. */
  heightAboveRoof: number
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

export interface Project {
  meta: ProjectMeta
  floors: Floor[]
  /**
   * Floor-spanning stairs. A sibling of `floors` because each stair connects two
   * floors; see the design specification, sections 3.1 and 3.2.
   */
  stairs: Stair[]
  /** Chimney stacks that cross floors. Absent means none; removing the last one clears the key. */
  chimneys?: Chimney[]
  /**
   * Saved environment scenes (named observation conditions). Optional and empty by
   * default: `createEmptyProject` initializes it and the version-15 migration backfills
   * it, so it is present on every version-15-and-later project. Reassigned whole by an
   * undoable command so the inverse-capture proxy records the root-level change. Absent
   * means no saved scenes.
   */
  environmentScenes?: EnvironmentScene[]
  /** The user data of each room, bound to the room by its wall faces and a point. Absent means none. */
  roomRecords?: readonly RoomRecord[]
  /**
   * The parts of walls and ceilings with a finish of their own, a later one over an earlier one.
   * A region whose room record or floor is missing is kept and shows nowhere. A span or a part that
   * names a missing wall is kept and skipped, and the rest of the region shows. Absent means none.
   */
  finishRegions?: FinishRegion[]
  /** Project-local, user-editable palettes (design spec 3.1). Absent means none. */
  palettes?: ProjectPalette[] | undefined
  /**
   * Surface paint assignments keyed by surfaceKey(ref). An entry under `room-floor:<roomRecordId>`,
   * `room-ceiling:<roomRecordId>`, or `room-walls:<roomRecordId>` is one room's own finish and
   * replaces, for that room, the entry of its story under `floor:<floorId>`, `ceiling:<floorId>`,
   * or `story-walls:<floorId>`. An entry whose room record is missing is kept and shows nowhere. A
   * stretch of a wall toward a room draws the first of these that has an entry: the whole side
   * under `wall-face:<wallId>:<side>`, the walls of its room, then the walls of its story. An entry
   * under `wall-face:<wallId>:<side>:exterior` is the wall's own cladding, for the outdoor faces of
   * that side, and an entry under `story-exterior:<floorId>` is the cladding of every outdoor face
   * of that story. An outdoor face draws the first of these that has an entry: the wall's own
   * cladding, the cladding of its story, then the whole side. An entry under `finish-region:<id>`
   * is the finish of one region of `finishRegions`. Absent means none.
   */
  paint?: Record<string, SurfaceTreatment> | undefined
  /** Optional site metadata (design spec 3.1). Absent means none. */
  site?: Site | undefined
  /** The light the project opens in, set only on the user's click. Absent means the computed opening light. */
  openingLight?: OpeningLight
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}
