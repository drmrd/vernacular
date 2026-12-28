// An invented house of one story for the covers of finish regions: the walls of the outdoor faces
// tests, divided by a partition into a left and a right room, with walls 2400 mm high.

import { houseProject } from '../bay/bay-house-test-support'
import { colorFromHex } from '../color/color'
import { regionKey } from '../commands/testing/finish-region-fixture'
import { polygonArea } from '../geometry/polygon'
import { faceExtent, finishRegionFaces, wallFaceCovers } from '../index'
import type { FacePolygon, FinishRegionInput, WallFaceCovers } from '../index'
import type {
  AlongRef,
  FaceRun,
  FaceSpan,
  FinishRegion,
  FinishRegionPart,
  FinishRegionScope,
  HeightRef,
  WallFaceId,
} from '../model/finish-regions'
import { createFloor } from '../model/factories'
import { solidTreatment } from '../model/paint'
import type { Project, RoomRecord, Wall } from '../model/types'
import { DEPTH_MM, WIDTH_MM, roomRecord, wall } from './outdoor-faces-test-support'
import { deriveSceneGraph } from './scene-graph'

export const FLOOR_ID = 'ground'
export const CEILING_MM = 2400
const PARTITION_X_MM = 3000
const WAINSCOT_TOP_MM = 900
const SAME_PLACE_MM = 0.5
const SAME_AREA_MM2 = 1

/** The four walls of the house, counterclockwise, so the left side of each is indoors. */
export function houseWallsBetween(westX = 0, eastX = WIDTH_MM): Wall[] {
  const southWest = { x: westX, y: 0 }
  const southEast = { x: eastX, y: 0 }
  const northEast = { x: eastX, y: DEPTH_MM }
  const northWest = { x: westX, y: DEPTH_MM }
  return [
    wall('south', southWest, southEast),
    wall('east', southEast, northEast),
    wall('north', northEast, northWest),
    wall('west', northWest, southWest),
  ]
}

export const PARTITION = wall(
  'partition',
  { x: PARTITION_X_MM, y: 0 },
  { x: PARTITION_X_MM, y: DEPTH_MM },
)

export function partitioned(walls: readonly Wall[] = houseWallsBetween()): Wall[] {
  return [...walls, PARTITION]
}

export function leftRecord(details: Partial<RoomRecord> = {}): RoomRecord {
  const anchor = { x: 1500, y: 2000 }
  const bound = { id: 'left-room', anchor, ...details }
  return roomRecord(['south', 'partition', 'north', 'west'], bound)
}

export function rightRecord(): RoomRecord {
  const anchor = { x: 4500, y: 2000 }
  return roomRecord(['south', 'east', 'north', 'partition'], { id: 'right-room', anchor })
}

export const LEFT: FinishRegionScope = { kind: 'room', roomRecordId: 'left-room' }
export const RIGHT: FinishRegionScope = { kind: 'room', roomRecordId: 'right-room' }
export const OUTSIDE: FinishRegionScope = { kind: 'story-exterior', floorId: FLOOR_ID }

export const fromBottom = (mm: number): HeightRef => ({ from: 'bottom', mm })
export const fromTop = (mm: number): HeightRef => ({ from: 'top', mm })
export const fromMiddle = (mm: number): HeightRef => ({ from: 'center', mm })
export const atStart = (mm: number): AlongRef => ({ from: 'start', mm })
export const atEnd = (mm: number): AlongRef => ({ from: 'end', mm })
export const atCenter = (mm: number): AlongRef => ({ from: 'center', mm })

export function side(wallId: string, which: WallFaceId['side']): WallFaceId {
  return { wallId, side: which }
}

export function alongSpans(...spans: FaceSpan[]): FaceRun {
  return { kind: 'faces', spans }
}

type Band = Extract<FinishRegionPart, { kind: 'band' }>

/** A band on every face of the scope from the floor to 900 mm, unless `changes` says other. */
export function bandPart(changes: Partial<Omit<Band, 'kind'>> = {}): Band {
  const run: FaceRun = { kind: 'all' }
  const top = fromBottom(WAINSCOT_TOP_MM)
  return { kind: 'band', run, bottom: fromBottom(0), top, ...changes }
}

export function band(
  id: string,
  scope: FinishRegionScope,
  changes: Partial<Omit<Band, 'kind'>> = {},
): FinishRegion {
  return { id, scope, parts: [bandPart(changes)] }
}

export interface HouseParts {
  readonly walls?: readonly Wall[]
  readonly records?: readonly RoomRecord[]
  readonly regions?: readonly FinishRegion[]
  /** True when no region has a paint entry. */
  readonly unpainted?: boolean
}

/** What a caller passes for the first story of a project: its geometry from the scene graph. */
export function inputOf(project: Project): FinishRegionInput {
  const [geometry] = deriveSceneGraph(project).planGeometry ?? []
  const [floor] = project.floors
  if (geometry === undefined || floor === undefined) throw new Error('the project has no story')
  const { finishRegions: regions, paint } = project
  return { geometry, wallTopMm: floor.defaultCeilingHeight, regions, paint }
}

function paintOf(regions: readonly FinishRegion[]): Project['paint'] {
  const sage = solidTreatment(colorFromHex('#9aa583'), 'satin')
  return Object.fromEntries(regions.map(({ id }) => [regionKey(id), sage]))
}

/** The input for the partitioned house with both its rooms, with a paint entry for each region. */
export function houseInput(parts: HouseParts = {}): FinishRegionInput {
  const { walls = partitioned(), records = [leftRecord(), rightRecord()], regions = [] } = parts
  const floor = createFloor('Ground', {
    id: FLOOR_ID,
    walls: [...walls],
    defaultCeilingHeight: CEILING_MM,
  })
  const project = {
    ...houseProject(floor),
    roomRecords: [...records],
    finishRegions: [...regions],
  }
  return inputOf(parts.unpainted ? project : { ...project, paint: paintOf(regions) })
}

interface Rect {
  fromMm: number
  toMm: number
  bottomMm: number
  topMm: number
}

/** The rectangle a piece fills. A piece that does not fill its bounds is an error. */
function rectOf(piece: FacePolygon): Rect {
  const xs = piece.map(({ x }) => x)
  const ys = piece.map(({ y }) => y)
  const rect = {
    fromMm: Math.min(...xs),
    toMm: Math.max(...xs),
    bottomMm: Math.min(...ys),
    topMm: Math.max(...ys),
  }
  const bounds = (rect.toMm - rect.fromMm) * (rect.topMm - rect.bottomMm)
  if (Math.abs(Math.abs(polygonArea([...piece])) - bounds) > SAME_AREA_MM2) {
    throw new Error(`not a rectangle: ${JSON.stringify(piece)}`)
  }
  return rect
}

const levelsOf = ({ bottomMm, topMm }: Rect): string =>
  `${Math.round(bottomMm)} to ${Math.round(topMm)}`

/** The rectangles with those of one height that touch or overlap made one. */
function joined(rects: readonly Rect[]): Rect[] {
  const ordered = [...rects].sort(
    (first, second) =>
      levelsOf(first).localeCompare(levelsOf(second)) || first.fromMm - second.fromMm,
  )
  return ordered.reduce<Rect[]>((done, rect) => {
    const last = done.at(-1)
    const meets = last !== undefined && rect.fromMm <= last.toMm + SAME_PLACE_MM
    if (!meets || levelsOf(last) !== levelsOf(rect)) return [...done, rect]
    return [...done.slice(0, -1), { ...last, toMm: Math.max(last.toMm, rect.toMm) }]
  }, [])
}

function rectText(rect: Rect): string {
  return `${Math.round(rect.fromMm)} to ${Math.round(rect.toMm)} at ${levelsOf(rect)}`
}

/** One line for each stretch that the pieces under one label fill, in a fixed order. */
function linesOf(pieces: readonly { label: string; piece: FacePolygon }[]): string[] {
  const labels = [...new Set(pieces.map(({ label }) => label))]
  return labels
    .flatMap((label) => {
      const own = pieces.filter((each) => each.label === label)
      return joined(own.map(({ piece }) => rectOf(piece))).map(
        (rect) => `${label}: ${rectText(rect)}`,
      )
    })
    .sort()
}

export function regionOfCover({ surface }: WallFaceCovers['covers'][number]): string {
  return surface.kind === 'finish-region' ? surface.regionId : surface.kind
}

/** The covers as lines: wall, side, and region, then the stretch and the heights in mm. */
export function coverLines(input: FinishRegionInput): string[] {
  return linesOf(
    wallFaceCovers(input).flatMap(({ wallId, side: which, covers }) =>
      covers.flatMap((cover) => {
        const label = `${wallId} ${which} ${regionOfCover(cover)}`
        return cover.pieces.map((piece) => ({ label, piece }))
      }),
    ),
  )
}

/** The pieces of one region as lines, with or without a paint entry. */
export function regionLines(input: FinishRegionInput, regionId: string): string[] {
  return linesOf(
    finishRegionFaces(input, regionId).flatMap(({ wallId, side: which, pieces }) =>
      pieces.map((piece) => ({ label: `${wallId} ${which}`, piece })),
    ),
  )
}

export function extentText(
  input: FinishRegionInput,
  scope: FinishRegionScope,
  face: WallFaceId,
): string {
  const extent = faceExtent(input, scope, face)
  return extent === undefined ? 'none' : rectText(extent)
}
