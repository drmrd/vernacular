import { describe, expect, it } from 'vitest'
import { roomTarget, setRoomCustomPolygon, setRoomName } from '../commands/handlers/room-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import type { PlanEdge } from '../geometry/ring-edges'
import { pointInRegion } from '../geometry/region-difference'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { createEmptyProject, createFloor, createOpening, createWall } from '../model/factories'
import type { Floor, Point, Project } from '../model/types'
import type { RoomSceneNode, SceneGraph } from './scene-graph'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

type WallLine = readonly [fromX: number, fromY: number, toX: number, toY: number]

/** Walls 200 thick, so an outer face lies 100 outside the line of its wall. */
function floorWith(id: string, lines: readonly WallLine[], elevation = 0): Floor {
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
function loop({ x: west, y: north }: Point, { x: east, y: south }: Point): WallLine[] {
  return [
    [west, north, east, north],
    [east, north, east, south],
    [east, south, west, south],
    [west, south, west, north],
  ]
}

const ONE_ROOM = loop({ x: 0, y: 0 }, { x: 3000, y: 3000 })
/** A west and an east room with one wall between them, on x = 3000. */
const PAIR: WallLine[] = [...loop({ x: 0, y: 0 }, { x: 6000, y: 3000 }), [3000, 0, 3000, 3000]]
/** A deep west room and a shallow east room. */
const UNEVEN_PAIR: WallLine[] = [
  [0, 0, 6000, 0],
  [6000, 0, 6000, 2000],
  [6000, 2000, 3000, 2000],
  [3000, 0, 3000, 4000],
  [3000, 4000, 0, 4000],
  [0, 4000, 0, 0],
]
/** A square room of free-standing walls in the middle of a larger one. */
const ROOM_IN_A_ROOM = [
  ...loop({ x: 0, y: 0 }, { x: 9000, y: 9000 }),
  ...loop({ x: 3000, y: 3000 }, { x: 6000, y: 6000 }),
]
/** A hall with three rooms along its long side at y = 2000. */
const HALL_AND_THREE: WallLine[] = [
  ...loop({ x: 0, y: 0 }, { x: 6000, y: 4000 }),
  [0, 2000, 6000, 2000],
  [2000, 2000, 2000, 4000],
  [4000, 2000, 4000, 4000],
]

const WEST = { x: 1500, y: 1500 }
const EAST = { x: 4500, y: 1500 }

function houseWith(...floors: Floor[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors }
}

function roomAt(graph: SceneGraph, point: Point, floorId = 'f'): RoomSceneNode {
  const room = graph.rooms.find(
    ({ floorId: floorOfRoom, polygon, holes = [] }) =>
      floorOfRoom === floorId && pointInRegion(point, { outline: polygon, holes }),
  )
  if (room === undefined) throw new Error(`expected a room around ${point.x}, ${point.y}`)
  return room
}

interface Run {
  line: string
  low: number
  high: number
}

function runOf({ from, to }: PlanEdge): Run {
  const alongY = from.x === to.x
  if (!alongY && from.y !== to.y) throw new Error('expected a stretch along an axis')
  const [start, end] = alongY ? [from.y, to.y] : [from.x, to.x]
  const line = alongY ? `x = ${from.x}` : `y = ${from.y}`
  return { line, low: Math.min(start, end), high: Math.max(start, end) }
}

/** The shared stretches of a room, ordered along the lines they lie on. */
function sortedRuns(room: RoomSceneNode): Run[] {
  const runs = (room.sharedSides ?? []).map(runOf)
  return runs.sort((a, b) => a.line.localeCompare(b.line) || a.low - b.low)
}

/** The stretches that give a length a second time, which the joined text would hide. */
function repeatedRuns(room: RoomSceneNode): Run[] {
  return sortedRuns(room).filter((run, index, runs) =>
    runs.slice(0, index).some((earlier) => earlier.line === run.line && run.low < earlier.high),
  )
}

/**
 * The shared stretches of a room as text, so that neither their direction, their order, nor the
 * places where one straight stretch is cut into pieces count.
 */
function sharedRuns(room: RoomSceneNode): string[] {
  const joined: Run[] = []
  for (const run of sortedRuns(room)) {
    const last = joined.at(-1)
    if (last?.line === run.line && run.low <= last.high) last.high = Math.max(last.high, run.high)
    else joined.push({ ...run })
  }
  return joined.map(({ line, low, high }) => `${line}: ${low} to ${high}`)
}

describe('the sides that a room node shares with other rooms of its floor', () => {
  it('names the side on a common wall on both rooms, out to the outer faces', () => {
    const graph = deriveSceneGraph(houseWith(floorWith('f', PAIR)))

    expect(sharedRuns(roomAt(graph, WEST))).toEqual(['x = 3000: -100 to 3100'])
    expect(sharedRuns(roomAt(graph, EAST))).toEqual(['x = 3000: -100 to 3100'])
  })

  it('names each part of an outline that has the neighbor just outside it, where one steps out', () => {
    const graph = deriveSceneGraph(houseWith(floorWith('f', UNEVEN_PAIR)))

    expect(sharedRuns(roomAt(graph, WEST))).toEqual([
      'x = 3000: -100 to 2000',
      'x = 3100: 2000 to 2100',
      'y = 2000: 3000 to 3100',
    ])
    expect(sharedRuns(roomAt(graph, { x: 4500, y: 1000 }))).toEqual([
      'x = 3000: -100 to 2100',
      'y = 2100: 3000 to 3100',
    ])
  })

  it('names all four sides of a room inside a room, and none of the room around it', () => {
    const graph = deriveSceneGraph(houseWith(floorWith('f', ROOM_IN_A_ROOM)))

    expect(sharedRuns(roomAt(graph, { x: 4500, y: 4500 }))).toEqual([
      'x = 2900: 2900 to 6100',
      'x = 6100: 2900 to 6100',
      'y = 2900: 2900 to 6100',
      'y = 6100: 2900 to 6100',
    ])
    expect(roomAt(graph, { x: 1500, y: 1500 })).not.toHaveProperty('sharedSides')
  })

  it('names the parts of one long side that each of three neighbors shares', () => {
    const graph = deriveSceneGraph(houseWith(floorWith('f', HALL_AND_THREE)))

    expect(sharedRuns(roomAt(graph, { x: 3000, y: 1000 }))).toEqual(['y = 2000: -100 to 6100'])
  })

  it('is absent on the only room of a floor, also over a room with the same outline', () => {
    const graph = deriveSceneGraph(
      houseWith(floorWith('ground', ONE_ROOM), floorWith('f', ONE_ROOM, 2800)),
    )

    expect(roomAt(graph, WEST, 'ground')).not.toHaveProperty('sharedSides')
    expect(roomAt(graph, WEST)).not.toHaveProperty('sharedSides')
  })

  it('is absent on the only room of a floor whose custom outline crosses itself', () => {
    const project = houseWith(floorWith('f', ONE_ROOM))
    const derive = createSceneGraphDeriver()
    const outline = [
      { x: 0, y: 0 },
      { x: 2000, y: 2000 },
      { x: 2000, y: 0 },
      { x: 0, y: 1000 },
    ]

    projectDispatcher(project).dispatch(
      setRoomCustomPolygon(roomTarget(roomAt(derive(project), WEST)), outline),
    )
    const { rooms } = derive(project)

    expect(rooms.map(({ polygon }) => polygon)).toEqual([outline])
    expect(rooms[0]).not.toHaveProperty('sharedSides')
  })
})

/** The west room before and after the east room gets an outline of its own, from one deriver. */
function westRoomAcrossEastOutline(outline: Point[]) {
  const project = houseWith(floorWith('f', PAIR))
  const derive = createSceneGraphDeriver()
  const before = derive(project)
  const target = roomTarget(roomAt(before, EAST))

  projectDispatcher(project).dispatch(setRoomCustomPolygon(target, outline))

  return { previous: roomAt(before, WEST), after: derive(project) }
}

function rectangle(corner: Point, opposite: Point): Point[] {
  return [corner, { x: opposite.x, y: corner.y }, opposite, { x: corner.x, y: opposite.y }]
}

describe('the shared sides after an edit', () => {
  const touching = rectangle({ x: 3000, y: 500 }, { x: 5000, y: 2000 })

  it.each([
    ['one way round', touching],
    ['the other way round', [...touching].reverse()],
  ])(
    'follow the custom outline of a neighbor that touches a part of the side, drawn %s',
    (_, outline) => {
      const { after } = westRoomAcrossEastOutline(outline)

      expect(sharedRuns(roomAt(after, WEST))).toEqual(['x = 3000: 500 to 2000'])
      expect(sharedRuns(roomAt(after, { x: 4000, y: 1000 }))).toEqual(['x = 3000: 500 to 2000'])
    },
  )

  it('leave a room whose neighbor gets a custom outline away from it', () => {
    const { previous, after } = westRoomAcrossEastOutline(
      rectangle({ x: 4000, y: 0 }, { x: 5000, y: 3000 }),
    )
    const next = roomAt(after, WEST)

    expect(sharedRuns(previous)).toEqual(['x = 3000: -100 to 3100'])
    expect(next).not.toHaveProperty('sharedSides')
    expect(next).not.toBe(previous)
  })

  it('follow each change of a neighbor outline, and each undo of one', () => {
    const project = houseWith(floorWith('f', PAIR))
    const derive = createSceneGraphDeriver()
    const dispatcher = projectDispatcher(project)
    const target = roomTarget(roomAt(derive(project), EAST))
    const westRuns = () => sharedRuns(roomAt(derive(project), WEST))
    const setEastOutline = (top: number, bottom: number) =>
      dispatcher.dispatch(
        setRoomCustomPolygon(target, rectangle({ x: 3000, y: top }, { x: 5000, y: bottom })),
      )

    setEastOutline(500, 2000)
    expect(westRuns()).toEqual(['x = 3000: 500 to 2000'])
    setEastOutline(1000, 2500)
    expect(westRuns()).toEqual(['x = 3000: 1000 to 2500'])
    dispatcher.undo()
    expect(westRuns()).toEqual(['x = 3000: 500 to 2000'])
    dispatcher.undo()
    expect(westRuns()).toEqual(['x = 3000: -100 to 3100'])
  })

  it('stay as they are on a room node that a rename rebuilds', () => {
    const project = houseWith(floorWith('f', PAIR))
    const derive = createSceneGraphDeriver()
    const dispatcher = projectDispatcher(project)
    dispatcher.dispatch(setRoomName(roomTarget(roomAt(derive(project), WEST)), 'Parlor'))
    const previous = roomAt(derive(project), WEST)

    dispatcher.dispatch(setRoomName(roomTarget(previous), 'Library'))
    const next = roomAt(derive(project), WEST)

    expect(sharedRuns(previous)).toEqual(['x = 3000: -100 to 3100'])
    expect(next).not.toBe(previous)
    expect(next.sharedSides).toEqual(previous.sharedSides)
  })

  it('leave a room whose neighbor goes away', () => {
    const derive = createSceneGraphDeriver()

    const previous = roomAt(derive(houseWith(floorWith('f', PAIR))), WEST)
    const next = roomAt(derive(houseWith(floorWith('f', ONE_ROOM))), WEST)

    expect(sharedRuns(previous)).toEqual(['x = 3000: -100 to 3100'])
    expect(next).not.toHaveProperty('sharedSides')
  })

  it('stay on the same room node when a door goes into the common wall', () => {
    const floor = floorWith('f', PAIR)
    const door = createOpening({
      type: 'single-swing-door',
      hostWallId: 'f-4',
      position: 1500,
      width: 800,
    })
    const derive = createSceneGraphDeriver()

    const previous = roomAt(derive(houseWith(floor)), WEST)
    const next = roomAt(derive(houseWith({ ...floor, openings: [door] })), WEST)

    expect(next).toBe(previous)
    expect(sharedRuns(next)).toEqual(['x = 3000: -100 to 3100'])
  })
})

describe('the shared sides where custom outlines meet, miss, or lie over each other', () => {
  it('hold no stretch without length where two corners of a custom outline almost meet', () => {
    const { after } = westRoomAcrossEastOutline([
      { x: 3000, y: 1000.0005 },
      { x: 3000, y: 1000 },
      { x: 5000, y: 1000 },
      { x: 5000, y: 3000 },
      { x: 3000, y: 3000 },
    ])
    const east = roomAt(after, { x: 4000, y: 2000 })

    expect(sharedRuns(east)).toEqual(['x = 3000: 1000.0005 to 3000'])
    for (const room of [roomAt(after, WEST), east]) {
      for (const { low, high } of sortedRuns(room)) {
        expect(high - low).toBeGreaterThan(LENGTH_TOLERANCE_MM)
      }
    }
  })

  it('leave an inner room whose custom outline stays inside the hole of the room around it', () => {
    const project = houseWith(floorWith('f', ROOM_IN_A_ROOM))
    const derive = createSceneGraphDeriver()
    const previous = roomAt(derive(project), { x: 4500, y: 4500 })

    projectDispatcher(project).dispatch(
      setRoomCustomPolygon(
        roomTarget(previous),
        rectangle({ x: 3500, y: 3500 }, { x: 5500, y: 5500 }),
      ),
    )

    expect(previous.sharedSides).not.toBeUndefined()
    expect(roomAt(derive(project), { x: 4500, y: 4500 })).not.toHaveProperty('sharedSides')
  })

  it('leave two rooms whose custom outlines lie on the same side of each of their lines', () => {
    const project = houseWith(floorWith('f', PAIR))
    const derive = createSceneGraphDeriver()
    const dispatcher = projectDispatcher(project)
    const before = derive(project)
    const outline = rectangle({ x: 2000, y: 500 }, { x: 4000, y: 2500 })

    for (const point of [WEST, EAST]) {
      dispatcher.dispatch(setRoomCustomPolygon(roomTarget(roomAt(before, point)), outline))
    }

    expect(sharedRuns(roomAt(before, WEST))).toEqual(['x = 3000: -100 to 3100'])
    const { rooms } = derive(project)
    expect(rooms).toHaveLength(2)
    for (const room of rooms) expect(room).not.toHaveProperty('sharedSides')
  })

  it('name a part once when two rooms lie beyond it', () => {
    const project = houseWith(floorWith('f', HALL_AND_THREE))
    const derive = createSceneGraphDeriver()
    const dispatcher = projectDispatcher(project)
    const before = derive(project)
    const outline = rectangle({ x: 1000, y: 2000 }, { x: 3000, y: 3000 })

    for (const x of [1000, 3000]) {
      const target = roomTarget(roomAt(before, { x, y: 3000 }))
      dispatcher.dispatch(setRoomCustomPolygon(target, outline))
    }
    const hall = roomAt(derive(project), { x: 3000, y: 1000 })

    expect(sharedRuns(hall)).toEqual(['y = 2000: 1000 to 3000', 'y = 2000: 4000 to 6100'])
    expect(repeatedRuns(hall)).toEqual([])
  })
})
