import { builtinElementTypes } from '../registries/element-types'
import { getEntry } from '../registries/registry'
import type { AssetReference } from './asset-reference'
import type {
  Chimney,
  Dimension,
  Floor,
  FurnitureFit,
  FurnitureFootprint,
  FurnitureInstance,
  Opening,
  OpeningOrientation,
  PeriodId,
  Point,
  Project,
  Stair,
  StairConnection,
  StairRunType,
  StyleTag,
  Underlay,
  UnitSystem,
  Wall,
} from './types'

// v2 introduces the optional top-level `roomOverrides` map; v3 adds the
// per-floor `openings` array; v4 adds the per-floor `dimensions` array; v5
// renames the project `era` field to `period`, adds the optional project
// `style`, and adds the optional per-floor `periodOverride` and `styleOverride`
// (the per-room period, style, purpose, and sub-purpose ride inside the optional
// roomOverrides map and need no migration); v6 adds the top-level floor-spanning
// `stairs` array; v7 replaces each underlay's bare `image` with a discriminated
// `source`, wrapping the existing image in a raster source; v8 adds the optional
// top-level `palettes`, `paint`, and `site` fields (all absent-by-default, so the
// migration is a structural pass-through); v9 generalizes a paint assignment into a
// SurfaceTreatment union, wrapping each legacy assignment as a solid treatment;
// v10 adds the per-floor `furniture` array (an absent-by-default backfill migration);
// v11 adds a per-furniture `height` field (an absent-by-default backfill migration);
// v12 adds an optional `Wall.constructionProfile` registry-id field (a passthrough migration);
// v13 adds an optional `Site.gradeElevation` field (a passthrough migration);
// v14 adds an optional `Site.timezone` field (a passthrough migration);
// v15 adds the optional top-level `environmentScenes` array (a backfill migration);
// v16 adds an optional WeatherConditions.cloudCover field (a passthrough migration);
// v17 rebinds dash-era `roomOverrides` keys onto the pipe-joined keys `roomKey`
// derives today (a data-rewriting migration; the stored shape is unchanged).
// v18 writes the junctions of the old 1 mm graph rule into the wall ends as exact points
// (a data-rewriting migration; the stored shape is unchanged).
// v19 rewrites `roomOverrides` into the optional top-level `roomRecords` list and removes the field
// (a data-rewriting migration).
export const CURRENT_SCHEMA_VERSION = 19

/**
 * The additive revision of the current schema version that this build publishes. See ADR-0178,
 * and section 4.1 of the format specification for the fields of each revision. Revisions 1 to 3
 * of version 17 added the optional `meta.schemaRevision`, Opening.entrance, and
 * Project.openingLight fields. Revisions 1 to 5 of version 18 added the optional
 * FurnitureInstance.fit field, the `tiled-image` surface treatment, the optional Floor.roofs
 * field, the optional Project.chimneys field, and the optional Floor.porches field. Version 19
 * starts again at revision 0. Revision 1 of version 19 rewords the surface treatment
 * description and adds no field and no migration. Revision 2 adds the optional Roof.profile field.
 * Revision 3 rewords the description of Porch.outline and adds no field and no migration.
 * Revision 4 adds the optional PorchRoof.profile field, and revision 5 the optional Floor.bays
 * and Opening.projection fields. Revision 6 adds the optional RoofEdge.gutter field. Revision 7
 * rewords the description of Project.paint for the keys of one room's own finish and adds no field
 * and no migration. Revision 8 adds the optional Opening.sill and Opening.lintel fields.
 * Revision 9 rewords the description of Project.paint for the keys of the cladding of a wall and
 * of a story, and the surface treatment description for cladding patterns and the meaning of
 * their `scale`. It adds no field and no migration.
 * Revision 10 adds the optional Project.finishRegions field and rewords the description of
 * Project.paint for the key of a finish region. Revision 11 adds the optional `brick` field of the
 * `pattern` surface treatment and rewords the surface treatment description for it. Revision 12
 * rewords the description of Project.paint for the keys of the walls of a room and of a story, and
 * the surface treatment description for the coverings of interior walls and the meaning of their
 * `scale`. It adds no field and no migration.
 * Revision 13 adds the optional Porch.deckMaterial, PorchSteps.material, PorchSteps.cheekWalls,
 * PorchEdge.gutter, and Bay.endDepth fields.
 */
export const CURRENT_SCHEMA_REVISION = 13

/** MVP default ceiling height: eight feet (2438.4 mm), rounded to the nearest whole millimeter. */
export const DEFAULT_CEILING_HEIGHT_MM = 2438

export interface NewProjectOptions {
  name: string
  units: UnitSystem
  period: PeriodId
  style?: StyleTag
  appVersion: string
}

export function createEmptyProject(options: NewProjectOptions): Project {
  return {
    meta: {
      name: options.name,
      units: options.units,
      period: options.period,
      ...(options.style !== undefined ? { style: options.style } : {}),
      schemaVersion: CURRENT_SCHEMA_VERSION,
      appVersion: options.appVersion,
      registryVersions: {},
    },
    floors: [],
    stairs: [],
    environmentScenes: [],
  }
}

// A nominal interior partition: a 2x4 stud wall (89 mm) with finish on both
// faces lands near 114 mm. Period plaster-and-lath walls are thicker; wall
// construction types arrive in Phase 1, so a single default suffices here.
export const DEFAULT_WALL_THICKNESS_MM = 114

export interface NewWallOptions {
  id?: string
  thickness?: number
}

export function createWall(start: Point, end: Point, options: NewWallOptions = {}): Wall {
  return {
    id: options.id ?? globalThis.crypto.randomUUID(),
    start,
    end,
    thickness: options.thickness ?? DEFAULT_WALL_THICKNESS_MM,
  }
}

export interface NewFloorOptions {
  id?: string
  elevation?: number
  defaultCeilingHeight?: number
  walls?: Wall[]
}

export function createFloor(name: string, options: NewFloorOptions = {}): Floor {
  return {
    id: options.id ?? globalThis.crypto.randomUUID(),
    name,
    elevation: options.elevation ?? 0,
    defaultCeilingHeight: options.defaultCeilingHeight ?? DEFAULT_CEILING_HEIGHT_MM,
    walls: options.walls ?? [],
    underlays: [],
    openings: [],
    dimensions: [],
    furniture: [],
  }
}

// A nominal interior door leaf: 32 in wide by 80 in tall (813 mm by 2032 mm),
// rounded to whole millimeters.
export const DEFAULT_OPENING_WIDTH_MM = 813
export const DEFAULT_OPENING_HEIGHT_MM = 2032

export interface NewOpeningOptions {
  type: string
  hostWallId: string
  position: number
  width?: number
  height?: number
  sillHeight?: number
  orientation?: OpeningOrientation
  id?: string
}

// Doors sit on the floor; the sill height only matters for windows and other
// raised openings, so the fallback when an element type omits it is zero.
const DEFAULT_OPENING_SILL_HEIGHT_MM = 0

function openingDefaults(type: string): {
  width: number
  height: number
  sillHeight: number
} {
  const params = getEntry(builtinElementTypes, type)?.opening
  return {
    width: params?.defaultWidth ?? DEFAULT_OPENING_WIDTH_MM,
    height: params?.defaultHeight ?? DEFAULT_OPENING_HEIGHT_MM,
    sillHeight: params?.defaultSillHeight ?? DEFAULT_OPENING_SILL_HEIGHT_MM,
  }
}

export function createOpening(options: NewOpeningOptions): Opening {
  const defaults = openingDefaults(options.type)
  return {
    id: options.id ?? globalThis.crypto.randomUUID(),
    type: options.type,
    hostWallId: options.hostWallId,
    position: options.position,
    width: options.width ?? defaults.width,
    height: options.height ?? defaults.height,
    sillHeight: options.sillHeight ?? defaults.sillHeight,
    orientation: options.orientation ?? { hinge: 'start', facing: 'positive' },
  }
}

// A nominal single-flue masonry stack: 24 in square (610 mm), rising 3 ft
// (914 mm) above the roof, the usual minimum clearance; rounded to whole
// millimeters.
export const DEFAULT_CHIMNEY_WIDTH_MM = 610
export const DEFAULT_CHIMNEY_DEPTH_MM = 610
export const DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM = 914

export interface NewChimneyOptions {
  position: Point
  baseFloorId: string
  id?: string
  width?: number
  depth?: number
  rotation?: number
  heightAboveRoof?: number
}

export function createChimney(options: NewChimneyOptions): Chimney {
  return {
    id: options.id ?? globalThis.crypto.randomUUID(),
    position: options.position,
    width: options.width ?? DEFAULT_CHIMNEY_WIDTH_MM,
    depth: options.depth ?? DEFAULT_CHIMNEY_DEPTH_MM,
    rotation: options.rotation ?? 0,
    baseFloorId: options.baseFloorId,
    heightAboveRoof: options.heightAboveRoof ?? DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM,
  }
}

// Pre-calibration baseline: one world millimeter per source image pixel. The
// calibration tool replaces this once the user matches a known dimension;
// calibrated scans typically land well above 1 (often tens of millimeters per
// pixel for a whole-floor plan scanned at low resolution).
export const DEFAULT_UNDERLAY_MM_PER_PIXEL = 1

export interface NewUnderlayOptions {
  image: AssetReference
  width: number
  height: number
}

export function createUnderlay(options: NewUnderlayOptions): Underlay {
  return {
    id: globalThis.crypto.randomUUID(),
    source: { kind: 'raster', image: options.image },
    width: options.width,
    height: options.height,
    placement: {
      offset: { x: 0, y: 0 },
      millimetersPerPixel: DEFAULT_UNDERLAY_MM_PER_PIXEL,
      rotation: 0,
    },
    opacity: 1,
    visible: true,
  }
}

export interface NewDimensionOptions {
  start: Point
  end: Point
  offset?: number
  id?: string
}

export function createDimension(options: NewDimensionOptions): Dimension {
  return {
    id: options.id ?? globalThis.crypto.randomUUID(),
    start: options.start,
    end: options.end,
    offset: options.offset ?? 0,
  }
}

// A nominal residential stair: 36 in wide (914 mm) by a 3000 mm plan footprint,
// rounded to whole millimeters.
export const DEFAULT_STAIR_WIDTH_MM = 914
export const DEFAULT_STAIR_LENGTH_MM = 3000

export interface NewStairOptions {
  runType?: StairRunType
  position?: Point
  width?: number
  length?: number
  rotation?: number
  connection: StairConnection
  id?: string
}

export function createStair(options: NewStairOptions): Stair {
  return {
    id: options.id ?? globalThis.crypto.randomUUID(),
    runType: options.runType ?? 'straight',
    position: options.position ?? { x: 0, y: 0 },
    width: options.width ?? DEFAULT_STAIR_WIDTH_MM,
    length: options.length ?? DEFAULT_STAIR_LENGTH_MM,
    rotation: options.rotation ?? 0,
    connection: options.connection,
  }
}

// A nominal square footprint for furniture items without a specific footprint:
// 600 mm is a common seat depth for sofas, chairs, and dining chairs, and
// works as a neutral starting size. Mirror the DEFAULT_WALL_THICKNESS_MM
// approach of naming the scalar so no-magic-numbers never fires.
const DEFAULT_FURNITURE_DIMENSION_MM = 600

export const DEFAULT_FURNITURE_FOOTPRINT_MM: FurnitureFootprint = {
  width: DEFAULT_FURNITURE_DIMENSION_MM,
  depth: DEFAULT_FURNITURE_DIMENSION_MM,
}

// A neutral standing height in millimeters for a furniture piece whose asset declares
// no height; mirrors the named-scalar approach of DEFAULT_FURNITURE_DIMENSION_MM so
// no-magic-numbers never fires.
export const DEFAULT_FURNITURE_HEIGHT_MM = 750

export interface NewFurnitureOptions {
  assetRef: AssetReference
  position: Point
  footprint: FurnitureFootprint
  rotation?: number
  elevationZ?: number
  height?: number
  fit?: FurnitureFit
  name?: string
  id?: string
}

export function createFurnitureInstance(options: NewFurnitureOptions): FurnitureInstance {
  return {
    id: options.id ?? globalThis.crypto.randomUUID(),
    assetRef: options.assetRef,
    position: options.position,
    rotation: options.rotation ?? 0,
    elevationZ: options.elevationZ ?? 0,
    footprint: options.footprint,
    height: options.height ?? DEFAULT_FURNITURE_HEIGHT_MM,
    ...(options.fit !== undefined ? { fit: options.fit } : {}),
    ...(options.name !== undefined ? { name: options.name } : {}),
  }
}
