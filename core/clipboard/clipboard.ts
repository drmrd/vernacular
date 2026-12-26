import { asRecord, isInteger } from '../format/codec/json-values'
import { translatePoint } from '../geometry/point'
import { pathEnd, pathStart, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import type { Dimension, Floor, Opening, Point, Wall } from '../model/types'

/** The format of the project that a copy comes from. */
export interface ClipboardSource {
  readonly schemaVersion: number
  /** The revision that a save of that project would write. */
  readonly schemaRevision: number
}

export interface ClipboardSnapshot {
  walls: Wall[]
  openings: Opening[]
  dimensions: Dimension[]
  /** Absent when no bay was copied. */
  bays?: Bay[]
  /** Absent when it is not known where the copy comes from. */
  source?: ClipboardSource
}

/** The `bays` field, or none of it for no bays, as on a floor. */
function baysField(bays: Bay[]): { bays?: Bay[] } {
  return bays.length === 0 ? {} : { bays }
}

/**
 * Gathers the selected walls and dimensions. An opening or a bay is included only when its host
 * wall is also selected, because without its host wall it cannot be re-hosted on paste.
 */
export function buildClipboardSnapshot(
  floor: Floor,
  entityIds: Iterable<string>,
): ClipboardSnapshot {
  const selectedIds = new Set(entityIds)
  const walls = floor.walls.filter((wall) => selectedIds.has(wall.id))
  const selectedWallIds = new Set(walls.map((wall) => wall.id))
  const openings = floor.openings.filter((opening) => selectedWallIds.has(opening.hostWallId))
  const bays = (floor.bays ?? []).filter((bay) => selectedWallIds.has(bay.hostWallId))
  const dimensions = floor.dimensions.filter((dimension) => selectedIds.has(dimension.id))
  return { walls, openings, dimensions, ...baysField(bays) }
}

const CLIPBOARD_KIND = 'vernacular/clipboard'
const CLIPBOARD_VERSION = 1

interface ClipboardEnvelope {
  kind: typeof CLIPBOARD_KIND
  version: typeof CLIPBOARD_VERSION
  snapshot: ClipboardSnapshot
}

function isClipboardSnapshot(value: unknown): value is ClipboardSnapshot {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    Array.isArray(candidate.walls) &&
    Array.isArray(candidate.openings) &&
    Array.isArray(candidate.dimensions) &&
    Array.isArray(candidate.bays ?? [])
  )
}

function isClipboardEnvelope(value: unknown): value is ClipboardEnvelope {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    candidate.kind === CLIPBOARD_KIND &&
    candidate.version === CLIPBOARD_VERSION &&
    isClipboardSnapshot(candidate.snapshot)
  )
}

function isClipboardSource(value: unknown): value is ClipboardSource {
  const source = asRecord(value)
  return isInteger(source?.schemaVersion) && isInteger(source?.schemaRevision)
}

/** The snapshot without a `source` that does not name a version and a revision. */
function withReadableSource({ source, ...entities }: ClipboardSnapshot): ClipboardSnapshot {
  return isClipboardSource(source) ? { ...entities, source } : entities
}

/** Serializes a clipboard snapshot into a versioned, kind-tagged JSON envelope. */
export function serializeClipboard(snapshot: ClipboardSnapshot): string {
  return JSON.stringify({ kind: CLIPBOARD_KIND, version: CLIPBOARD_VERSION, snapshot })
}

/** Parses a clipboard envelope, returning its snapshot or undefined when the payload is invalid. */
export function deserializeClipboard(text: string): ClipboardSnapshot | undefined {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return undefined
  }
  if (!isClipboardEnvelope(parsed)) {
    return undefined
  }
  return withReadableSource(parsed.snapshot)
}

export interface InstantiatedEntities {
  walls: Wall[]
  openings: Opening[]
  dimensions: Dimension[]
  /** Absent when no bay was instantiated. */
  bays?: Bay[]
  /** The new id of every instantiated entity (walls, openings, dimensions, then bays), with no duplicates. */
  ids: string[]
}

function cloneWalls(
  walls: Wall[],
  offset: Point,
  mint: () => string,
): [Wall[], Map<string, string>] {
  const idByOldWallId = new Map<string, string>()
  const cloned = walls.map((wall) => {
    const id = mint()
    idByOldWallId.set(wall.id, id)
    const path = wallPath(wall)
    return {
      ...wall,
      id,
      start: translatePoint(pathStart(path), offset),
      end: translatePoint(pathEnd(path), offset),
    }
  })
  return [cloned, idByOldWallId]
}

function cloneHosted<Item extends Opening | Bay>(
  items: Item[],
  idByOldWallId: Map<string, string>,
  mint: () => string,
): Item[] {
  const cloned: Item[] = []
  for (const item of items) {
    const hostWallId = idByOldWallId.get(item.hostWallId)
    if (hostWallId === undefined) {
      continue
    }
    cloned.push({ ...item, id: mint(), hostWallId })
  }
  return cloned
}

function cloneDimensions(dimensions: Dimension[], offset: Point, mint: () => string): Dimension[] {
  return dimensions.map((dimension) => ({
    ...dimension,
    id: mint(),
    start: translatePoint(dimension.start, offset),
    end: translatePoint(dimension.end, offset),
  }))
}

/**
 * Clones a snapshot's entities with fresh ids, offsetting geometry and remapping host walls. An
 * opening or a bay is instantiated only when its host wall is part of the snapshot, because without
 * it there is no wall to re-host it on.
 */
export function instantiateClipboard(
  snapshot: ClipboardSnapshot,
  offset: Point,
  mintId: () => string = () => globalThis.crypto.randomUUID(),
): InstantiatedEntities {
  const [walls, idByOldWallId] = cloneWalls(snapshot.walls, offset, mintId)
  const openings = cloneHosted(snapshot.openings, idByOldWallId, mintId)
  const dimensions = cloneDimensions(snapshot.dimensions, offset, mintId)
  const bays = cloneHosted(snapshot.bays ?? [], idByOldWallId, mintId)
  const ids = [...walls, ...openings, ...dimensions, ...bays].map((entity) => entity.id)
  return { walls, openings, dimensions, ...baysField(bays), ids }
}
