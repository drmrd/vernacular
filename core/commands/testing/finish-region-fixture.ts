// Finish regions written out by hand, for the format tests and the extensions fixture. The parts
// hold every part kind, both runs, and every anchor, a distance below zero included.

import { colorFromHex } from '../../color/color'
import type {
  FinishRegion,
  FinishRegionPart,
  FinishRegionScope,
  Project,
  WallFaceId,
} from '../../index'
import { solidTreatment } from '../../model/paint'
import { GROUND_FLOOR_ID, PARLOR_RECORD_ID, twoLoopsWithOneRecord } from './room-record-fixtures'

const DADO_TOP_MM = 900
const HALF_PANEL_MM = 600
const HALF_STRIPE_MM = 150
const END_STRIP_MM = 450
const BORDER_DEPTH_MM = 300
const CEILING_IN_MM = 600

function bandParts(wall: WallFaceId): FinishRegionPart[] {
  const middleSpan = {
    ...wall,
    from: { from: 'center' as const, mm: -HALF_PANEL_MM },
    to: { from: 'center' as const, mm: HALF_PANEL_MM },
  }
  return [
    {
      kind: 'band',
      run: { kind: 'all', except: [wall] },
      bottom: { from: 'bottom', mm: 0 },
      top: { from: 'bottom', mm: DADO_TOP_MM },
    },
    {
      kind: 'band',
      run: { kind: 'faces', spans: [middleSpan] },
      bottom: { from: 'center', mm: -HALF_STRIPE_MM },
      top: { from: 'top', mm: 0 },
    },
  ]
}

function outlinePart(wall: WallFaceId): FinishRegionPart {
  return {
    kind: 'outline',
    ...wall,
    corners: [
      { along: { from: 'start', mm: 0 }, up: { from: 'bottom', mm: 0 } },
      { along: { from: 'end', mm: END_STRIP_MM }, up: { from: 'top', mm: 0 } },
      { along: { from: 'center', mm: -HALF_PANEL_MM }, up: { from: 'center', mm: HALF_STRIPE_MM } },
    ],
  }
}

function ceilingParts(wall: WallFaceId): FinishRegionPart[] {
  const atStart = { ...wall, along: { from: 'start' as const, mm: 0 } }
  const atEnd = { ...wall, along: { from: 'end' as const, mm: 0 } }
  const inTheRoom = { ...wall, along: { from: 'center' as const, mm: 0 }, inMm: CEILING_IN_MM }
  return [
    {
      kind: 'ceiling-band',
      run: { kind: 'faces', spans: [{ ...wall }] },
      depthMm: BORDER_DEPTH_MM,
    },
    { kind: 'ceiling-side', lines: [{ from: inTheRoom, to: atEnd }] },
    { kind: 'ceiling-outline', corners: [atStart, atEnd, inTheRoom] },
  ]
}

/** A band on each kind of run, an outline, and each part of a ceiling, all naming one wall side. */
export function partsOfEachKind(wall: WallFaceId): FinishRegionPart[] {
  return [...bandParts(wall), outlinePart(wall), ...ceilingParts(wall)]
}

/** The id of the region whose room record the project does not hold. */
export const ORPHAN_REGION_ID = 'orphan-frieze'

/** The one region of the project that has a name. */
export const NAMED_REGION_ID = 'region-0'

const ROOM: FinishRegionScope = { kind: 'room', roomRecordId: PARLOR_RECORD_ID }
const OUTSIDE: FinishRegionScope = { kind: 'story-exterior', floorId: GROUND_FLOOR_ID }
const SOUTH_WALL: WallFaceId = { wallId: `${GROUND_FLOOR_ID}-south`, side: 'left' }
const PAINT = solidTreatment(colorFromHex('#9aa583'), 'satin')

/** A region for each part: parts of a ceiling on the room, and the rest on both scopes in turn. */
function regionOf(part: FinishRegionPart, index: number): FinishRegion {
  const scope = index % 2 === 1 && !part.kind.startsWith('ceiling') ? OUTSIDE : ROOM
  const id = `region-${String(index)}`
  return { id, scope, parts: [part], ...(id === NAMED_REGION_ID && { name: 'Dado' }) }
}

function regions(): FinishRegion[] {
  const parts = partsOfEachKind(SOUTH_WALL)
  const orphan: FinishRegion = {
    id: ORPHAN_REGION_ID,
    scope: { kind: 'room', roomRecordId: 'removed-room' },
    parts: parts.slice(0, 1),
  }
  return [...parts.map(regionOf), orphan]
}

/**
 * A project with a room record, a region for each part, and a region of a room with no record. The
 * first two regions and the orphan have a paint entry; the others have none.
 */
export function projectWithFinishRegions(): Project {
  const painted = [NAMED_REGION_ID, 'region-1', ORPHAN_REGION_ID]
  const paint = Object.fromEntries(painted.map((id) => [`finish-region:${id}`, PAINT]))
  return { ...twoLoopsWithOneRecord(), finishRegions: regions(), paint }
}

/** A band from the floor to a dado height on every face of the scope. */
export function wainscotParts(): FinishRegionPart[] {
  const top = { from: 'bottom' as const, mm: DADO_TOP_MM }
  return [{ kind: 'band', run: { kind: 'all' }, bottom: { from: 'bottom', mm: 0 }, top }]
}

export function roomScope(roomRecordId: string): FinishRegionScope {
  return { kind: 'room', roomRecordId }
}

export function exteriorScope(floorId: string): FinishRegionScope {
  return { kind: 'story-exterior', floorId }
}

/** A region as a project holds it, written out by hand, with a wainscot. */
export function storedRegion(id: string, scope: FinishRegionScope): FinishRegion {
  return { id, scope, parts: wainscotParts() }
}

/** The paint key of a region, written out as the file holds it. */
export function regionKey(id: string): string {
  return `finish-region:${id}`
}

/** The second region of the main room in the extensions fixture. */
export const SPARE_REGION_ID = 'finish-region-spare'

/** The region on the outside of the upper story in the extensions fixture. */
export const UPPER_REGION_ID = 'finish-region-upper'

interface FixtureRegionIds {
  mainFinishRegion: string
  mainRoomRecord: string
  mainWall: string
  upperFloor: string
}

/**
 * The finish regions of the extensions fixture: two of one room, the first with a part of each kind,
 * and one of the outside of the upper story.
 */
export function fixtureFinishRegions(
  ids: FixtureRegionIds,
  probed: <T extends object>(value: T, carrier: string) => T,
): FinishRegion[] {
  const region: FinishRegion = {
    id: ids.mainFinishRegion,
    name: 'Wainscot',
    scope: { kind: 'room', roomRecordId: ids.mainRoomRecord },
    parts: partsOfEachKind({ wallId: ids.mainWall, side: 'left' }),
  }
  const spare = storedRegion(SPARE_REGION_ID, roomScope(ids.mainRoomRecord))
  const upper = storedRegion(UPPER_REGION_ID, exteriorScope(ids.upperFloor))
  return [region, spare, upper].map((each) => probed(each, each.id))
}
