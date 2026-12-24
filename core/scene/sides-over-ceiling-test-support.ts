import type { PlanEdge } from '../geometry/ring-edges'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Point, Project } from '../model/types'
import type { RoomSceneNode, SceneGraph } from './scene-graph'

type WallLine = readonly [fromX: number, fromY: number, toX: number, toY: number]

export const LOWER = 'ground'
export const UPPER = 'upper'
export const UPPER_ELEVATION_MM = 3000

/** Walls 200 thick, so a face lies 100 from the line of its wall. */
export function floorWith(id: string, lines: readonly WallLine[], elevation = 0): Floor {
  const walls = lines.map(([fromX, fromY, toX, toY], index) =>
    createWall(
      { x: fromX, y: fromY },
      { x: toX, y: toY },
      { id: `${id}-${index}`, thickness: 200 },
    ),
  )
  return createFloor(id, { id, elevation, walls })
}

/** The four walls around a rectangle: north, east, south, west. */
export function loop({ x: west, y: north }: Point, { x: east, y: south }: Point): WallLine[] {
  return [
    [west, north, east, north],
    [east, north, east, south],
    [east, south, west, south],
    [west, south, west, north],
  ]
}

const WIDE_CORNER = { x: 6000, y: 4000 }
const MIDDLE_X = 3000

/** One room, with its clear outline from 100, 100 to 5900, 3900. */
export const WIDE = loop({ x: 0, y: 0 }, WIDE_CORNER)
/** One room, with its clear outline from 100, 100 to 2900, 3900. */
export const NARROW = loop({ x: 0, y: 0 }, { x: 3000, y: 4000 })
/** The wide room with a partition on x = 3000. */
export const PAIR: WallLine[] = [...WIDE, [MIDDLE_X, 0, MIDDLE_X, WIDE_CORNER.y]]

export function lower(lines: readonly WallLine[]): Floor {
  return floorWith(LOWER, lines)
}

export function upper(lines: readonly WallLine[]): Floor {
  return floorWith(UPPER, lines, UPPER_ELEVATION_MM)
}

/** An upper room whose outer outline runs from 900, 900 to 5100, 3100. */
export const INSIDE = upper(loop({ x: 1000, y: 1000 }, { x: 5000, y: 3000 }))
/** An upper room set back to the east and south: outer outline from -100, -100 to 4100, 3100. */
export const SET_BACK = upper(loop({ x: 0, y: 0 }, { x: 4000, y: 3000 }))

export function houseWith(...floors: Floor[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors }
}

export function onlyRoomOf(graph: SceneGraph, floorId: string): RoomSceneNode {
  const [room, ...others] = graph.rooms.filter((candidate) => candidate.floorId === floorId)
  if (room === undefined || others.length > 0) throw new Error(`expected one room on ${floorId}`)
  return room
}

/** The field that the room node does not declare yet. */
type OverCeiling = RoomSceneNode & { readonly sidesOverCeiling?: readonly PlanEdge[] }

interface Run {
  line: string
  low: number
  high: number
}

function wholeMillimeters({ x, y }: Point): Point {
  return { x: Math.round(x), y: Math.round(y) }
}

function runOf(stretch: PlanEdge): Run {
  const from = wholeMillimeters(stretch.from)
  const to = wholeMillimeters(stretch.to)
  const alongY = from.x === to.x
  if (!alongY && from.y !== to.y) throw new Error('expected a stretch along an axis')
  const [start, end] = alongY ? [from.y, to.y] : [from.x, to.x]
  const line = alongY ? `x = ${from.x}` : `y = ${from.y}`
  return { line, low: Math.min(start, end), high: Math.max(start, end) }
}

function sortedRuns(room: OverCeiling): Run[] {
  const runs = (room.sidesOverCeiling ?? []).map(runOf)
  return runs.sort((a, b) => a.line.localeCompare(b.line) || a.low - b.low)
}

/** The stretches that give a length a second time, which the joined text would hide. */
export function repeatedRuns(room: RoomSceneNode): Run[] {
  return sortedRuns(room).filter((run, index, runs) =>
    runs.slice(0, index).some((earlier) => earlier.line === run.line && run.low < earlier.high),
  )
}

/**
 * The stretches over a ceiling as text in whole millimeters, so that neither their direction,
 * their order, nor the places where one straight stretch is cut into pieces count.
 */
export function ceilingRuns(room: RoomSceneNode): string[] {
  const joined: Run[] = []
  for (const run of sortedRuns(room)) {
    const last = joined.at(-1)
    if (last?.line === run.line && run.low <= last.high) last.high = Math.max(last.high, run.high)
    else joined.push({ ...run })
  }
  return joined.map(({ line, low, high }) => `${line}: ${low} to ${high}`)
}

export const ALL_OF_INSIDE = [
  'x = 5100: 900 to 3100',
  'x = 900: 900 to 3100',
  'y = 3100: 900 to 5100',
  'y = 900: 900 to 5100',
]
/** What `INSIDE` has over the narrow room. */
export const WEST_OF_INSIDE = [
  'x = 900: 900 to 3100',
  'y = 3100: 900 to 2900',
  'y = 900: 900 to 2900',
]
/** What `SET_BACK` has over the wide room: a part of its east side and of its south side. */
export const PARTS_OF_SET_BACK = ['x = 4100: 100 to 3100', 'y = 3100: 100 to 4100']
