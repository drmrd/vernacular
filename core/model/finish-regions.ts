import type { SurfaceRef } from './paint'
import type { Extensions, Project } from './types'

/** What a finish region belongs to: one room, by its room record, or the outside of one story. */
export type FinishRegionScope =
  | { kind: 'room'; roomRecordId: string }
  | { kind: 'story-exterior'; floorId: string }

/** One side of one wall. */
export interface WallFaceId {
  wallId: string
  side: 'left' | 'right'
}

/**
 * A distance in millimeters along a wall side, from an end or the middle of its extent in the
 * scope. From the center, a value below zero is toward the start of the wall.
 */
export interface AlongRef {
  from: 'start' | 'end' | 'center'
  mm: number
}

/** A height in millimeters: up from the bottom of the scope, down from its top, or up from its middle. */
export interface HeightRef {
  from: 'bottom' | 'top' | 'center'
  mm: number
}

/** A stretch of one wall side. An absent end is the end of the extent. */
export interface FaceSpan extends WallFaceId {
  from?: AlongRef
  to?: AlongRef
}

/** The wall faces that a part runs along: every face of the scope, or the listed stretches. */
export type FaceRun =
  | { kind: 'all'; except?: readonly WallFaceId[] }
  | { kind: 'faces'; spans: readonly FaceSpan[] }

/** A point of a ceiling: a place along a wall side and a distance from that wall into the room. */
export interface CeilingPoint extends WallFaceId {
  along: AlongRef
  /** Millimeters from the wall into the room. Absent means on the wall. */
  inMm?: number
}

/** A corner of an outline on a wall. */
export interface OutlineCorner {
  along: AlongRef
  up: HeightRef
}

/** A line across a ceiling, between two points on the walls. */
export interface CeilingLine {
  from: CeilingPoint
  to: CeilingPoint
}

/** One piece of a finish region, on the walls or on the ceiling. */
export type FinishRegionPart =
  | { kind: 'band'; run: FaceRun; bottom: HeightRef; top: HeightRef }
  | {
      kind: 'outline'
      wallId: string
      side: 'left' | 'right'
      corners: readonly OutlineCorner[]
    }
  | { kind: 'ceiling-band'; run: FaceRun; depthMm: number }
  | { kind: 'ceiling-side'; lines: readonly CeilingLine[] }
  | { kind: 'ceiling-outline'; corners: readonly CeilingPoint[] }

/** A part of the walls or the ceiling of one room, or of the outside of one story, with one finish (ADR-0326). */
export interface FinishRegion {
  id: string
  /** User-entered display name. Absent means no name. */
  name?: string
  scope: FinishRegionScope
  parts: readonly FinishRegionPart[]
  /** Third-party extension data; see {@link Extensions}. */
  extensions?: Extensions
}

/** The paint address of a region. */
export function finishRegionRef(region: Pick<FinishRegion, 'id' | 'scope'>): SurfaceRef {
  return { kind: 'finish-region', regionId: region.id, scope: region.scope.kind }
}

export function finishRegionsOfRoom(
  project: { finishRegions?: readonly FinishRegion[] | undefined },
  roomRecordId: string,
): FinishRegion[] {
  return (project.finishRegions ?? []).filter(
    ({ scope }) => scope.kind === 'room' && scope.roomRecordId === roomRecordId,
  )
}

export function finishRegionsOfStoryExterior(
  project: Pick<Project, 'finishRegions'>,
  floorId: string,
): FinishRegion[] {
  return (project.finishRegions ?? []).filter(
    ({ scope }) => scope.kind === 'story-exterior' && scope.floorId === floorId,
  )
}
