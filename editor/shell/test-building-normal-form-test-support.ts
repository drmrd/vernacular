import type { Floor, Point, Porch, Project } from '../../core'

// A project in a form that a building made in the editor and one written down share when they hold
// the same data. A wall, a floor, and a side of a porch go by where they stand and not by id, the
// elements of a floor lie in a sorted order, and an outline starts at its south-west corner. The
// ids, the names of the floors, the name of the project, and the version of the app that made it are
// left out. Every other field stays, one that a later version of the format adds too.

type Fields = Record<string, unknown>

/** The exact place, as text that writes both zeros alike. */
function place({ x, y }: Point): string {
  return `${x}, ${y}`
}

function wallPlaces(floor: Floor): ReadonlyMap<string, string> {
  return new Map(floor.walls.map(({ id, start, end }) => [id, `${place(start)} to ${place(end)}`]))
}

function without(element: object, ...names: readonly string[]): Fields {
  return Object.fromEntries(Object.entries(element).filter(([name]) => !names.includes(name)))
}

/** An outline as fields that carry the place of each corner, from the south-west corner on. */
function outlineOf(outline: readonly { readonly id: string; readonly start: Point }[]): Fields[] {
  const southWest = outline.reduce((best, { start }, index) => {
    const first = outline[best]!.start
    const isBefore = start.x < first.x || (start.x === first.x && start.y < first.y)
    return isBefore ? index : best
  }, 0)
  return [...outline.slice(southWest), ...outline.slice(0, southWest)].map((edge) => ({
    ...without(edge, 'id'),
    start: place(edge.start),
  }))
}

function sorted(elements: readonly Fields[]): Fields[] {
  return [...elements].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
}

function hosted(
  floor: Floor,
  elements: readonly { readonly id: string; readonly hostWallId: string }[],
): Fields[] {
  const walls = wallPlaces(floor)
  return elements.map((element) => ({
    ...without(element, 'id'),
    hostWallId: walls.get(element.hostWallId),
  }))
}

function porchInNormalForm(porch: Porch): Fields {
  const starts = new Map(porch.outline.map(({ id, start }) => [id, place(start)]))
  return {
    ...without(porch, 'id'),
    outline: outlineOf(porch.outline),
    steps: porch.steps.map((flight) => ({
      ...without(flight, 'id'),
      edgeId: starts.get(flight.edgeId),
    })),
  }
}

const FLOOR_ELEMENTS = ['walls', 'bays', 'openings', 'roofs', 'porches'] as const

function floorInNormalForm(floor: Floor): Fields {
  const { walls, bays = [], openings, roofs = [], porches = [] } = floor
  return {
    walls: sorted(
      walls.map((wall) => ({
        ...without(wall, 'id'),
        start: place(wall.start),
        end: place(wall.end),
      })),
    ),
    bays: sorted(hosted(floor, bays)),
    openings: sorted(hosted(floor, openings)),
    roofs: sorted(
      roofs.map((roof) => ({ ...without(roof, 'id'), outline: outlineOf(roof.outline) })),
    ),
    porches: sorted(porches.map(porchInNormalForm)),
    rest: without(floor, 'id', 'name', ...FLOOR_ELEMENTS),
  }
}

function chimneysInNormalForm({ chimneys = [], floors }: Project): Fields[] {
  return sorted(
    chimneys.map((chimney) => ({
      ...without(chimney, 'id'),
      baseFloorId: floors.findIndex(({ id }) => id === chimney.baseFloorId),
      position: place(chimney.position),
    })),
  )
}

function roomRecordsInNormalForm({ roomRecords = [], floors }: Project): Fields[] {
  const walls = new Map(floors.flatMap((floor) => [...wallPlaces(floor)]))
  return sorted(
    roomRecords.map((record) => ({
      ...without(record, 'id'),
      floorId: floors.findIndex(({ id }) => id === record.floorId),
      boundary: record.boundary.map((face) => ({ ...face, wallId: walls.get(face.wallId) })),
    })),
  )
}

export function floorsInNormalForm({ floors }: Project): Fields[] {
  return floors.map(floorInNormalForm)
}

/** Everything of a project but its floors. */
export function projectInNormalForm(project: Project): Fields {
  return {
    ...without(project, 'floors'),
    meta: without(project.meta, 'name', 'appVersion'),
    chimneys: chimneysInNormalForm(project),
    roomRecords: roomRecordsInNormalForm(project),
  }
}
